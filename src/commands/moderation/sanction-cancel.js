import { SlashCommandBuilder } from 'discord.js';

import { confirmationComponents } from '../../components/confirmationComponents.js';
import { NotFoundError } from '../../utils/errors.js';
import { deferReply, moderatorFromInteraction, normalizeCaseNumber } from '../common.js';

export const data = new SlashCommandBuilder()
  .setName('sanction-cancel')
  .setDescription('Cancel an active ban.')
  .addStringOption((option) =>
    option.setName('case').setDescription('Case number').setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName('reason')
      .setDescription('Reason for cancelling the ban')
      .setRequired(true)
      .setMaxLength(400),
  )
  .setDMPermission(false);

export async function execute(interaction, context) {
  await deferReply(interaction);
  const caseNumber = normalizeCaseNumber(interaction.options.getString('case', true));
  const moderationCase = await context.repositories.cases.findByCaseNumber(caseNumber);
  if (!moderationCase) throw new NotFoundError('Case not found.');
  const user = await context.robloxUsers.resolve(moderationCase.roblox_user_id);
  const reason = interaction.options.getString('reason', true);
  const moderator = moderatorFromInteraction(interaction);
  const token = context.pendingActions.create({
    authorId: interaction.user.id,
    action: 'sanction-cancel',
    data: { user, moderator, reason, sourceCaseNumber: caseNumber },
  });
  await interaction.editReply(
    confirmationComponents({
      token,
      action: 'sanction-cancel',
      user,
      reason,
    }),
  );
}
