import { SlashCommandBuilder } from 'discord.js';

import { noticeComponents } from '../../components/systemComponents.js';

export const data = new SlashCommandBuilder()
  .setName('ping')
  .setDescription('Display the bot and Discord gateway latency.')
  .setDMPermission(false);

export async function execute(interaction) {
  const startedAt = Date.now();
  await interaction.reply(
    noticeComponents('Measuring latency...', { title: 'Ping', ephemeral: true }),
  );
  const roundTrip = Date.now() - startedAt;
  await interaction.editReply(
    noticeComponents(
      `Round trip: ${roundTrip} ms\nDiscord WebSocket: ${interaction.client.ws.ping} ms`,
      { title: 'Ping', tone: 'success', ephemeral: true },
    ),
  );
}
