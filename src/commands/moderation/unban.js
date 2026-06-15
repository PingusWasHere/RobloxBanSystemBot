import { SlashCommandBuilder } from 'discord.js';

import { confirmationComponents } from '../../components/confirmationComponents.js';
import { deferReply, moderatorFromInteraction, normalizeCaseNumber } from '../common.js';

export const data = new SlashCommandBuilder()
  .setName('unban')
  .setDescription('Remove an active Roblox restriction from a user.')
  .addStringOption((option) =>
    option
      .setName('user')
      .setDescription('Roblox username, exact display name, or user ID')
      .setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName('reason')
      .setDescription('Reason for removing the restriction')
      .setRequired(true)
      .setMaxLength(400),
  )
  .addStringOption((option) =>
    option.setName('case').setDescription('Target ban case, for example RBX-000001'),
  )
  .setDMPermission(false);

export async function execute(interaction, context) {
  await deferReply(interaction, { ephemeral: true });
  const user = await context.robloxUsers.resolve(interaction.options.getString('user', true));
  const reason = interaction.options.getString('reason', true);
  const rawCase = interaction.options.getString('case');
  const sourceCaseNumber = rawCase ? normalizeCaseNumber(rawCase) : undefined;
  const moderator = moderatorFromInteraction(interaction);
  const token = context.pendingActions.create({
    authorId: interaction.user.id,
    action: 'unban',
    data: { user, moderator, reason, sourceCaseNumber },
  });
  await interaction.editReply(confirmationComponents({ token, action: 'unban', user, reason }));
}
