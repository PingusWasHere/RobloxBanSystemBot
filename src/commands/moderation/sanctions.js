import { SlashCommandBuilder } from 'discord.js';

import { casesListComponents } from '../../components/paginationComponents.js';
import { deferReply } from '../common.js';

export const data = new SlashCommandBuilder()
  .setName('sanctions')
  .setDescription('List and filter local moderation cases.')
  .addStringOption((option) =>
    option
      .setName('status')
      .setDescription('Case status')
      .addChoices(
        { name: 'Active', value: 'active' },
        { name: 'Expired', value: 'expired' },
        { name: 'Revoked', value: 'revoked' },
        { name: 'Failed', value: 'failed' },
      ),
  )
  .addStringOption((option) =>
    option
      .setName('type')
      .setDescription('Moderation action type')
      .addChoices(
        { name: 'Bans', value: 'ban' },
        { name: 'Kicks', value: 'kick' },
        { name: 'Unbans', value: 'unban' },
      ),
  )
  .addUserOption((option) => option.setName('moderator').setDescription('Discord moderator'))
  .addStringOption((option) =>
    option.setName('player').setDescription('Roblox username, display name, or user ID'),
  )
  .setDMPermission(false);

export async function execute(interaction, context) {
  await deferReply(interaction);
  const playerInput = interaction.options.getString('player');
  const user = playerInput ? await context.robloxUsers.resolve(playerInput) : null;
  const filters = {
    status: interaction.options.getString('status') ?? undefined,
    actionType: interaction.options.getString('type') ?? undefined,
    moderatorDiscordId: interaction.options.getUser('moderator')?.id,
    robloxUserId: user?.roblox_user_id,
  };
  const total = await context.repositories.cases.count(filters);
  const totalPages = Math.max(1, Math.ceil(total / 10));
  const stateToken = context.viewStates.create({
    type: 'sanctions',
    authorId: interaction.user.id,
    filters,
    totalPages,
  });
  const cases = await context.repositories.cases.list(filters, { limit: 10, offset: 0 });
  await interaction.editReply(
    casesListComponents({
      title: 'Moderation cases',
      cases,
      page: 0,
      totalPages,
      stateToken,
    }),
  );
}
