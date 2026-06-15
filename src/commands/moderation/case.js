import { SlashCommandBuilder } from 'discord.js';

import { caseComponents } from '../../components/moderationComponents.js';
import { deferReply, normalizeCaseNumber } from '../common.js';
import { NotFoundError } from '../../utils/errors.js';

export const data = new SlashCommandBuilder()
  .setName('case')
  .setDescription('Display a moderation case.')
  .addStringOption((option) =>
    option
      .setName('number')
      .setDescription('Case number, for example RBX-000001')
      .setRequired(true),
  )
  .setDMPermission(false);

export async function execute(interaction, context) {
  await deferReply(interaction);
  const caseNumber = normalizeCaseNumber(interaction.options.getString('number', true));
  const moderationCase = await context.repositories.cases.findByCaseNumber(caseNumber);
  if (!moderationCase) throw new NotFoundError('Case not found.');
  const events = await context.repositories.commandLogs.listByUserId(
    moderationCase.roblox_user_id,
    10,
  );
  await interaction.editReply(
    caseComponents(moderationCase, {
      showInternalNote: context.permissions.canViewInternalNotes(
        interaction.member,
        interaction.guildId,
      ),
      events,
    }),
  );
}
