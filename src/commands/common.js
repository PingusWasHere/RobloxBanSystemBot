import { MessageFlags } from 'discord.js';

import { ValidationError } from '../utils/errors.js';

export async function deferReply(interaction, { ephemeral = true } = {}) {
  if (ephemeral) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  } else {
    await interaction.deferReply();
  }
}

export function moderatorFromInteraction(interaction) {
  return {
    discordId: interaction.user.id,
    displayName:
      interaction.member?.displayName ?? interaction.user.globalName ?? interaction.user.tag,
  };
}

export function assertNotProtected(userId, config) {
  if (config.moderation.protectedRobloxUserIds.has(String(userId))) {
    throw new ValidationError('This Roblox user is protected by the configuration.');
  }
}

export function normalizeCaseNumber(value) {
  const normalized = String(value).trim().toUpperCase().replace(/^#/, '');
  if (!/^RBX-\d{6}$/.test(normalized)) {
    throw new ValidationError('Invalid case number. Expected format: RBX-000001.');
  }
  return normalized;
}
