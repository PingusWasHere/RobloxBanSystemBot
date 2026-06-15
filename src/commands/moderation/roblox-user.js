import { SlashCommandBuilder } from 'discord.js';

import { robloxProfileComponents } from '../../components/moderationComponents.js';
import { deferReply } from '../common.js';

export const data = new SlashCommandBuilder()
  .setName('roblox-user')
  .setDescription('Display public information about a Roblox user.')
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
  const [activeBan, history] = await Promise.all([
    context.repositories.cases.findActiveBanByUserId(user.roblox_user_id),
    context.repositories.cases.listByUserId(user.roblox_user_id, { limit: 1000 }),
  ]);
  const historyCount = history.length;
  await interaction.editReply(robloxProfileComponents(user, { activeBan, historyCount }));
}
