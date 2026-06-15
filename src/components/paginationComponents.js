import { ButtonStyle } from 'discord.js';

import { actionRow, button, container, separator, text, v2Payload } from '../utils/componentsV2.js';
import { discordTimestamp } from '../utils/roblox.js';

export function casesListComponents({
  title,
  cases,
  page,
  totalPages,
  stateToken,
  emptyMessage = 'No cases found.',
}) {
  const rows =
    cases.length === 0
      ? emptyMessage
      : cases
          .map(
            (item) =>
              `**${item.case_number}** | ${item.action_type} | ${item.status}\n${item.roblox_username} (\`${item.roblox_user_id}\`) | ${discordTimestamp(
                item.created_at,
                'R',
              )}`,
          )
          .join('\n\n');
  const components = [
    text(`# ${title}`),
    separator(),
    text(rows),
    text(`Page ${page + 1}/${Math.max(totalPages, 1)}`),
  ];
  if (stateToken) {
    components.push(
      actionRow([
        button({
          customId: `page:${stateToken}:prev`,
          label: 'Previous',
          style: ButtonStyle.Secondary,
          disabled: page <= 0,
        }),
        button({
          customId: `page:${stateToken}:next`,
          label: 'Next',
          style: ButtonStyle.Secondary,
          disabled: page >= totalPages - 1,
        }),
      ]),
    );
  }
  return v2Payload([container({ tone: 'info', components })], { ephemeral: true });
}
