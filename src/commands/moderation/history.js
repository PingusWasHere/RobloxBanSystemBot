import { SlashCommandBuilder } from 'discord.js';

import { casesListComponents } from '../../components/paginationComponents.js';
import { deferReply } from '../common.js';

export const data = new SlashCommandBuilder()
  .setName('history')
  .setDescription('Display the local moderation history of a Roblox user.')
  .addStringOption((option) =>
    option
      .setName('user')
      .setDescription('Roblox username, exact display name, or user ID')
      .setRequired(true),
  )
  .setDMPermission(false);

export async function execute(interaction, context) {
  await deferReply(interaction);
  const user = await context.robloxUsers.resolve(interaction.options.getString('user', true));
  const total = (
    await context.repositories.cases.listByUserId(user.roblox_user_id, {
      limit: 1000,
    })
  ).length;
  const totalPages = Math.max(1, Math.ceil(total / 10));
  const stateToken = context.viewStates.create({
    type: 'history',
    authorId: interaction.user.id,
    userId: user.roblox_user_id,
    totalPages,
  });
  const cases = await context.repositories.cases.listByUserId(user.roblox_user_id, {
    limit: 10,
    offset: 0,
  });
  await interaction.editReply(
    casesListComponents({
      title: `${user.username}'s moderation history`,
      cases,
      page: 0,
      totalPages,
      stateToken,
    }),
  );
}
