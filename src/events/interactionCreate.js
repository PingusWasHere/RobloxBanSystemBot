import { Events, PermissionFlagsBits } from 'discord.js';

import { cancelledComponents } from '../components/confirmationComponents.js';
import { moderationResultComponents } from '../components/moderationComponents.js';
import { casesListComponents } from '../components/paginationComponents.js';
import { noticeComponents } from '../components/systemComponents.js';
import { publicErrorMessage } from '../utils/errors.js';

const SENSITIVE_COMMANDS = new Set(['ban', 'unban', 'kick', 'sanction-edit', 'sanction-cancel']);

export function registerInteractionCreate(client, context) {
  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isChatInputCommand()) {
        await handleCommand(interaction, context);
        return;
      }
      if (interaction.isButton()) {
        await handleButton(interaction, context);
      }
    } catch (error) {
      const requestId = await context.audit.logError(interaction, error);
      const payload = noticeComponents(
        `${publicErrorMessage(error)}\nReference : \`${requestId}\``,
        { title: 'Error', tone: 'error', ephemeral: true },
      );
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(payload).catch(() => undefined);
      } else {
        await interaction.reply(payload).catch(() => undefined);
      }
    }
  });
}

async function handleCommand(interaction, context) {
  const command = context.commands.get(interaction.commandName);
  if (!command) return;
  if (
    !context.permissions.hasCommandPermission(
      interaction.member,
      interaction.commandName,
      interaction.guildId,
    )
  ) {
    await context.audit.logDenied(interaction);
    await interaction.reply(
      noticeComponents('You do not have permission to use this command.', {
        title: 'Access denied',
        tone: 'error',
        ephemeral: true,
      }),
    );
    return;
  }

  context.cooldowns.assertAllowed(interaction.user.id, {
    sensitive: SENSITIVE_COMMANDS.has(interaction.commandName),
  });
  await command.execute(interaction, context);
}

async function handleButton(interaction, context) {
  if (interaction.customId.startsWith('mod-confirm:')) {
    await handleConfirmation(interaction, context);
    return;
  }
  if (interaction.customId.startsWith('mod-cancel:')) {
    await handleCancellation(interaction, context);
    return;
  }
  if (interaction.customId.startsWith('page:')) {
    await handlePagination(interaction, context);
  }
}

function isAdministrator(interaction, context) {
  return (
    context.config.discord.allowAdministrators &&
    interaction.member?.permissions?.has(PermissionFlagsBits.Administrator)
  );
}

async function handleConfirmation(interaction, context) {
  const token = interaction.customId.slice('mod-confirm:'.length);
  const pending = context.pendingActions.get(token);
  if (!pending) {
    await interaction.reply(
      noticeComponents('This confirmation expired or has already been used.', {
        title: 'Invalid confirmation',
        tone: 'warning',
        ephemeral: true,
      }),
    );
    return;
  }
  if (pending.authorId !== interaction.user.id && !isAdministrator(interaction, context)) {
    await context.audit.logDenied(interaction);
    await interaction.reply(
      noticeComponents('Only the command author or an administrator can confirm this action.', {
        title: 'Access denied',
        tone: 'error',
        ephemeral: true,
      }),
    );
    return;
  }

  const permissionCommand =
    pending.action === 'sanction-cancel' ? 'sanction-cancel' : pending.action;
  if (
    !context.permissions.hasCommandPermission(
      interaction.member,
      permissionCommand,
      interaction.guildId,
    )
  ) {
    await context.audit.logDenied(interaction);
    await interaction.reply(
      noticeComponents('You no longer have permission to perform this action.', {
        title: 'Access denied',
        tone: 'error',
        ephemeral: true,
      }),
    );
    return;
  }

  const consumed = context.pendingActions.consume(token);
  if (!consumed) return;
  await interaction.deferUpdate();
  let result;
  if (consumed.action === 'ban') {
    result = await context.moderation.ban(consumed.data);
  } else if (consumed.action === 'unban' || consumed.action === 'sanction-cancel') {
    result = await context.moderation.unban(consumed.data);
  } else if (consumed.action === 'sanction-edit') {
    result = await context.moderation.editBan(consumed.data);
  } else {
    throw new Error(`Unknown confirmation action: ${consumed.action}`);
  }

  await interaction.editReply(
    moderationResultComponents(result, {
      title: result.idempotent ? 'State already applied' : 'Action applied',
      ephemeral: true,
    }),
  );
  if (consumed.action === 'ban' && consumed.data.privateResponse === false) {
    await interaction.followUp(
      moderationResultComponents(result, {
        title: result.idempotent ? 'State already applied' : 'Ban applied',
        ephemeral: false,
      }),
    );
  }
  if (result.case) await context.audit.logAction(result);
}

async function handleCancellation(interaction, context) {
  const token = interaction.customId.slice('mod-cancel:'.length);
  const pending = context.pendingActions.get(token);
  if (!pending) {
    await interaction.reply(
      noticeComponents('This confirmation expired or has already been used.', {
        title: 'Invalid confirmation',
        tone: 'warning',
        ephemeral: true,
      }),
    );
    return;
  }
  if (pending.authorId !== interaction.user.id && !isAdministrator(interaction, context)) {
    await context.audit.logDenied(interaction);
    await interaction.reply(
      noticeComponents('You cannot cancel this action.', {
        title: 'Access denied',
        tone: 'error',
        ephemeral: true,
      }),
    );
    return;
  }
  context.pendingActions.cancel(token);
  await interaction.update(cancelledComponents());
}

async function handlePagination(interaction, context) {
  const [, token, direction] = interaction.customId.split(':');
  const state = context.viewStates.get(token);
  if (!state) {
    await interaction.reply(
      noticeComponents('This paginated view has expired.', {
        title: 'View expired',
        tone: 'warning',
        ephemeral: true,
      }),
    );
    return;
  }
  if (state.authorId !== interaction.user.id && !isAdministrator(interaction, context)) {
    await interaction.reply(
      noticeComponents('This paginated view belongs to another user.', {
        title: 'Access denied',
        tone: 'error',
        ephemeral: true,
      }),
    );
    return;
  }
  const moved = context.viewStates.move(token, direction);
  let cases;
  let title;
  if (moved.type === 'history') {
    cases = await context.repositories.cases.listByUserId(moved.userId, {
      limit: 10,
      offset: moved.page * 10,
    });
    title = 'Moderation history';
  } else {
    cases = await context.repositories.cases.list(moved.filters, {
      limit: 10,
      offset: moved.page * 10,
    });
    title = 'Moderation cases';
  }
  await interaction.update(
    casesListComponents({
      title,
      cases,
      page: moved.page,
      totalPages: moved.totalPages,
      stateToken: token,
    }),
  );
}
