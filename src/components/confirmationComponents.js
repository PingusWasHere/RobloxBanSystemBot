import { ButtonStyle } from 'discord.js';

import {
  actionRow,
  button,
  container,
  profileSection,
  separator,
  text,
  v2Payload,
} from '../utils/componentsV2.js';
import { formatDuration } from '../utils/duration.js';
import { discordTimestamp } from '../utils/roblox.js';

export function confirmationComponents({ token, action, user, reason, duration, expiresAt }) {
  const actionLabel = {
    ban: 'Confirm ban',
    unban: 'Confirm unban',
    'sanction-edit': 'Confirm changes',
    'sanction-cancel': 'Confirm cancellation',
  }[action];

  return v2Payload(
    [
      container({
        tone: 'warning',
        components: [
          profileSection({
            avatarUrl: user.avatar_url,
            content: `# Confirmation required\n**${user.username}** (${user.display_name})\nUser ID: \`${user.roblox_user_id}\``,
          }),
          separator(),
          text(
            `Action: **${action}**\nDuration: ${
              duration ? formatDuration(duration.seconds, duration.isPermanent) : 'Not applicable'
            }\nExpiration: ${discordTimestamp(expiresAt)}\nReason: ${reason}`,
          ),
          actionRow([
            button({
              customId: `mod-confirm:${token}`,
              label: actionLabel,
              style: ButtonStyle.Danger,
            }),
            button({
              customId: `mod-cancel:${token}`,
              label: 'Cancel',
              style: ButtonStyle.Secondary,
            }),
          ]),
        ],
      }),
    ],
    { ephemeral: true },
  );
}

export function cancelledComponents() {
  return v2Payload(
    [
      container({
        tone: 'neutral',
        components: [text('# Action cancelled\nNo changes were applied.')],
      }),
    ],
    { ephemeral: true },
  );
}
