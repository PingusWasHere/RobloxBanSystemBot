import { SlashCommandBuilder } from 'discord.js';

import { moderationResultComponents } from '../../components/moderationComponents.js';
import { assertNotProtected, deferReply, moderatorFromInteraction } from '../common.js';

export const data = new SlashCommandBuilder()
  .setName('kick')
  .setDescription('Request the immediate removal of an online player.')
  .addStringOption((option) =>
    option
      .setName('user')
      .setDescription('Roblox username, exact display name, or user ID')
      .setRequired(true),
  )
  .addStringOption((option) =>
    option.setName('reason').setDescription('Reason for the kick').setMaxLength(400),
  )
  .addBooleanOption((option) =>
    option.setName('private').setDescription('Only show the response to you'),
  )
  .setDMPermission(false);

export async function execute(interaction, context) {
  const ephemeral = interaction.options.getBoolean('private') ?? true;
  await deferReply(interaction, { ephemeral });
  const user = await context.robloxUsers.resolve(interaction.options.getString('user', true));
  assertNotProtected(user.roblox_user_id, context.config);
  const result = await context.moderation.kick({
    user,
    moderator: moderatorFromInteraction(interaction),
    reason: interaction.options.getString('reason') ?? context.config.defaults.kickReason,
  });
  await interaction.editReply(
    moderationResultComponents(result, {
      title: 'Kick published',
      tone: 'success',
      ephemeral,
    }),
  );
  await context.audit.logAction(result);
}
