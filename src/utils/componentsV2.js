import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from 'discord.js';

import { COLORS } from '../config/constants.js';
import { truncate } from './roblox.js';

export function text(content) {
  return new TextDisplayBuilder().setContent(truncate(content, 4000));
}

export function separator() {
  return new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small);
}

export function actionRow(buttons) {
  return new ActionRowBuilder().addComponents(buttons);
}

export function button({ customId, label, style = ButtonStyle.Secondary, disabled = false }) {
  return new ButtonBuilder()
    .setCustomId(customId)
    .setLabel(label)
    .setStyle(style)
    .setDisabled(disabled);
}

export function container({ tone = 'neutral', components = [] }) {
  return new ContainerBuilder()
    .setAccentColor(COLORS[tone] ?? COLORS.neutral)
    .spliceComponents(0, 0, ...components);
}

export function profileSection({ content, avatarUrl, description = 'Roblox avatar' }) {
  const section = new SectionBuilder().addTextDisplayComponents(text(content));
  if (avatarUrl) {
    section.setThumbnailAccessory(
      new ThumbnailBuilder().setURL(avatarUrl).setDescription(description),
    );
  }
  return section;
}

export function v2Payload(components, { ephemeral = false } = {}) {
  return {
    components,
    flags: MessageFlags.IsComponentsV2 | (ephemeral ? MessageFlags.Ephemeral : 0),
    allowedMentions: { parse: [] },
  };
}
