import { SlashCommandBuilder } from 'discord.js';

import { statusComponents } from '../../components/moderationComponents.js';
import { deferReply } from '../common.js';

export const data = new SlashCommandBuilder()
  .setName('status')
  .setDescription('Display system health or the status of a request.')
  .addStringOption((option) =>
    option.setName('request-id').setDescription('Request UUID to inspect'),
  )
  .setDMPermission(false);

export async function execute(interaction, context) {
  await deferReply(interaction);
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const requestId = interaction.options.getString('request-id');
  const request = requestId
    ? await context.repositories.commandLogs.findByRequestId(requestId)
    : null;
  const [database, activeSanctions, commandsToday] = await Promise.all([
    context.database.healthCheck(),
    context.repositories.cases.count({ status: 'active' }),
    context.repositories.commandLogs.countSince(startOfDay.toISOString()),
  ]);
  await interaction.editReply(
    statusComponents({
      bot: 'operational',
      discord: interaction.client.isReady() ? 'connected' : 'disconnected',
      database,
      robloxConfigured: Boolean(context.config.roblox.universeId),
      discordPing: interaction.client.ws.ping,
      lastRobloxSuccess: context.robloxApi.lastSuccessAt,
      activeSanctions,
      commandsToday,
      request,
    }),
  );
}
