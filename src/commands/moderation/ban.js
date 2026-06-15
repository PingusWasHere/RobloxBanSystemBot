import { SlashCommandBuilder } from 'discord.js';

import { confirmationComponents } from '../../components/confirmationComponents.js';
import { parseDuration } from '../../utils/duration.js';
import { assertNotProtected, deferReply, moderatorFromInteraction } from '../common.js';

export const data = new SlashCommandBuilder()
  .setName('ban')
  .setDescription('Ban a Roblox user from the experience.')
  .addStringOption((option) =>
    option
      .setName('user')
      .setDescription('Roblox username, exact display name, or user ID')
      .setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName('duration')
      .setDescription('Examples: 30m, 2h, 7d, 1mo, permanent')
      .setRequired(true),
  )
  .addStringOption((option) =>
    option.setName('reason').setDescription('Reason shown to the player').setMaxLength(400),
  )
  .addStringOption((option) =>
    option
      .setName('internal-note')
      .setDescription('Private note visible only to authorized moderators')
      .setMaxLength(1000),
  )
  .addBooleanOption((option) =>
    option
      .setName('alt-detection')
      .setDescription('Apply the restriction to suspected alternate accounts'),
  )
  .addBooleanOption((option) =>
    option.setName('private').setDescription('Only show the final response to you'),
  )
  .setDMPermission(false);

export async function execute(interaction, context) {
  await deferReply(interaction, { ephemeral: true });
  const user = await context.robloxUsers.resolve(interaction.options.getString('user', true));
  assertNotProtected(user.roblox_user_id, context.config);
  const duration = parseDuration(interaction.options.getString('duration', true), {
    maxMs: context.config.moderation.maxTempBanMs,
  });
  const reason = interaction.options.getString('reason') ?? context.config.defaults.banReason;
  const internalNote = interaction.options.getString('internal-note');
  const excludeAltAccounts = interaction.options.getBoolean('alt-detection') === false;
  const privateResponse = interaction.options.getBoolean('private') ?? true;
  const moderator = moderatorFromInteraction(interaction);
  const expiresAt = duration.isPermanent
    ? null
    : new Date(Date.now() + duration.milliseconds).toISOString();
  const token = context.pendingActions.create({
    authorId: interaction.user.id,
    action: 'ban',
    data: {
      user,
      moderator,
      reason,
      internalNote,
      duration,
      excludeAltAccounts,
      privateResponse,
    },
  });
  await interaction.editReply(
    confirmationComponents({
      token,
      action: 'ban',
      user,
      reason,
      duration,
      expiresAt,
    }),
  );
}
