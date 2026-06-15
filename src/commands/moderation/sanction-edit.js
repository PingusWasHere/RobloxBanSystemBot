import { SlashCommandBuilder } from 'discord.js';

import { confirmationComponents } from '../../components/confirmationComponents.js';
import { parseDuration } from '../../utils/duration.js';
import { NotFoundError } from '../../utils/errors.js';
import { deferReply, moderatorFromInteraction, normalizeCaseNumber } from '../common.js';

export const data = new SlashCommandBuilder()
  .setName('sanction-edit')
  .setDescription('Edit an active ban.')
  .addStringOption((option) =>
    option.setName('case').setDescription('Case number').setRequired(true),
  )
  .addStringOption((option) =>
    option.setName('duration').setDescription('New ban duration').setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName('reason')
      .setDescription('New player-facing reason')
      .setRequired(true)
      .setMaxLength(400),
  )
  .addStringOption((option) =>
    option.setName('internal-note').setDescription('New private moderator note').setMaxLength(1000),
  )
  .addBooleanOption((option) =>
    option
      .setName('alt-detection')
      .setDescription('Apply the restriction to suspected alternate accounts'),
  )
  .setDMPermission(false);

export async function execute(interaction, context) {
  await deferReply(interaction);
  const caseNumber = normalizeCaseNumber(interaction.options.getString('case', true));
  const moderationCase = await context.repositories.cases.findByCaseNumber(caseNumber);
  if (!moderationCase) throw new NotFoundError('Case not found.');
  const user = await context.robloxUsers.resolve(moderationCase.roblox_user_id);
  const duration = parseDuration(interaction.options.getString('duration', true), {
    maxMs: context.config.moderation.maxTempBanMs,
  });
  const reason = interaction.options.getString('reason', true);
  const internalNote = interaction.options.getString('internal-note');
  const excludeAltAccounts = interaction.options.getBoolean('alt-detection') === false;
  const moderator = moderatorFromInteraction(interaction);
  const token = context.pendingActions.create({
    authorId: interaction.user.id,
    action: 'sanction-edit',
    data: {
      caseNumber,
      user,
      moderator,
      reason,
      internalNote,
      duration,
      excludeAltAccounts,
    },
  });
  await interaction.editReply(
    confirmationComponents({
      token,
      action: 'sanction-edit',
      user,
      reason,
      duration,
      expiresAt: duration.isPermanent
        ? null
        : new Date(Date.now() + duration.milliseconds).toISOString(),
    }),
  );
}
