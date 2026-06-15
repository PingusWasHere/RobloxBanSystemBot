import { container, profileSection, separator, text, v2Payload } from '../utils/componentsV2.js';
import { discordTimestamp, truncate } from '../utils/roblox.js';
import { formatDuration } from '../utils/duration.js';

function statusLine(value) {
  return value || 'unknown';
}

export function moderationResultComponents(
  result,
  { title, tone = 'success', ephemeral = false } = {},
) {
  const moderationCase = result.case;
  const restrictionStatus =
    moderationCase.metadata?.restriction ??
    (result.restriction?.gameJoinRestriction?.active ? 'applied' : 'removed');
  const messagingStatus =
    moderationCase.metadata?.messaging ??
    moderationCase.metadata?.delivery ??
    (result.messaging?.accepted ? 'published' : 'not published');
  const warning = result.warning ? `\n\n> **Warning:** ${result.warning}` : '';

  return v2Payload(
    [
      container({
        tone: result.warning ? 'warning' : tone,
        components: [
          text(`# ${title ?? 'Roblox moderation'}`),
          separator(),
          text(
            `**Player**\nUsername: ${moderationCase.roblox_username}\nDisplay name: ${moderationCase.roblox_display_name}\nUser ID: \`${moderationCase.roblox_user_id}\``,
          ),
          text(
            `**Action**\nType: ${moderationCase.action_type}\nDuration: ${formatDuration(
              moderationCase.duration_seconds,
              moderationCase.is_permanent,
            )}\nExpiration: ${discordTimestamp(moderationCase.expires_at)}\nReason: ${truncate(
              moderationCase.reason,
              400,
            )}`,
          ),
          text(
            `**Moderator**\nDiscord: ${moderationCase.moderator_tag}\nDiscord ID: \`${moderationCase.moderator_discord_id}\`\nCase: **#${moderationCase.case_number}**\nRequest ID: \`${
              result.requestId ?? moderationCase.request_id
            }\``,
          ),
          separator(),
          text(
            `**Status**\nRoblox restriction: ${statusLine(restrictionStatus)}\nServer message: ${statusLine(
              messagingStatus,
            )}\nLocal database: ${moderationCase.status}${warning}`,
          ),
        ],
      }),
    ],
    { ephemeral },
  );
}

export function caseComponents(moderationCase, { showInternalNote = false, events = [] } = {}) {
  const eventText =
    events.length === 0
      ? 'No associated events.'
      : events
          .slice(0, 10)
          .map(
            (event) =>
              `- ${event.created_at}: ${event.command_name} (${event.success ? 'success' : 'failed'})`,
          )
          .join('\n');
  const internal = showInternalNote
    ? `\nInternal note: ${moderationCase.internal_note || 'None'}`
    : '';
  const apiError = moderationCase.metadata?.errorCode ?? moderationCase.metadata?.messagingError;

  return v2Payload([
    container({
      tone: moderationCase.status === 'failed' ? 'error' : 'info',
      components: [
        text(`# Case ${moderationCase.case_number}`),
        separator(),
        text(
          `**Player**\n${moderationCase.roblox_username} (${moderationCase.roblox_display_name})\nID: \`${moderationCase.roblox_user_id}\``,
        ),
        text(
          `**Action**\nType: ${moderationCase.action_type}\nStatus: ${moderationCase.status}\nCreated: ${discordTimestamp(
            moderationCase.created_at,
          )}\nExpires: ${discordTimestamp(moderationCase.expires_at)}\nReason: ${
            moderationCase.reason
          }${internal}`,
        ),
        text(
          `**Moderator**\n${moderationCase.moderator_tag} (\`${moderationCase.moderator_discord_id}\`)`,
        ),
        separator(),
        text(`**Events**\n${eventText}`),
        ...(apiError ? [text(`**Recorded API error**\n\`${apiError}\``)] : []),
      ],
    }),
  ]);
}

export function robloxProfileComponents(user, { activeBan, historyCount }) {
  return v2Payload([
    container({
      tone: activeBan ? 'warning' : 'info',
      components: [
        profileSection({
          avatarUrl: user.avatar_url,
          content: `# Roblox profile\n**${user.username}**\nDisplay name: ${user.display_name}\nUser ID: \`${user.roblox_user_id}\``,
        }),
        separator(),
        text(
          `Account created: ${discordTimestamp(user.created_at)}\nBanned from this experience: ${
            activeBan ? `Yes (#${activeBan.case_number})` : 'No'
          }\nLocal cases: ${historyCount}`,
        ),
      ],
    }),
  ]);
}

export function statusComponents(status) {
  return v2Payload([
    container({
      tone: status.robloxConfigured && status.database ? 'success' : 'warning',
      components: [
        text('# System status'),
        separator(),
        text(
          `Bot: ${status.bot}\nDiscord: ${status.discord}\nDatabase storage: ${
            status.database ? 'operational' : 'unavailable'
          }\nRoblox configuration: ${status.robloxConfigured ? 'loaded' : 'incomplete'}`,
        ),
        text(
          `Discord latency: ${status.discordPing} ms\nLast successful Roblox request: ${
            status.lastRobloxSuccess ? discordTimestamp(status.lastRobloxSuccess, 'R') : 'none'
          }\nActive sanctions: ${status.activeSanctions}\nCommands today: ${status.commandsToday}`,
        ),
        ...(status.request
          ? [
              separator(),
              text(
                `**Request ${status.request.request_id}**\nCommand: ${
                  status.request.command_name
                }\nSuccessful: ${status.request.success ? 'yes' : 'no'}\nError: ${
                  status.request.error_code ?? 'none'
                }`,
              ),
            ]
          : []),
      ],
    }),
  ]);
}
