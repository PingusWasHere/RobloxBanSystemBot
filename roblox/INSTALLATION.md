# Roblox Bridge Installation

This guide installs the in-experience server bridge that receives authenticated moderation messages from the Discord bot.

## What the bridge does

- Subscribes to the configured `MessagingService` topic.
- Validates message size, structure, timestamps, action type, and signature.
- Rejects expired or replayed requests.
- Kicks an online player after a `kick` or `ban-notification` message.
- Maintains a short-lived in-memory ban cache to close the race between a live notification and `PlayerAdded`.
- Never exposes a moderation `RemoteEvent` to clients.

Roblox User Restrictions remains the source of truth for persistent bans. The bridge only handles real-time delivery.

## Requirements

- A published Roblox experience.
- Permission to edit and publish the experience.
- `Players.BanningEnabled` enabled in Studio.
- The same messaging topic used by `ROBLOX_MESSAGING_TOPIC`.
- A random command secret containing at least 32 characters.

## Studio setup

1. Open the experience in Roblox Studio.
2. In Explorer, select the `Players` service.
3. Enable `BanningEnabled` in Properties.
4. Open `ServerScriptService`.
5. Create a `ModuleScript` named `AdminConfig`.
6. Replace its contents with [`AdminConfig.lua`](./AdminConfig.lua).
7. Create a server `Script` named `RobloxAdminBridge`.
8. Replace its contents with [`RobloxAdminBridge.server.lua`](./RobloxAdminBridge.server.lua).
9. Confirm both instances are direct children of `ServerScriptService`.
10. Set `AdminConfig.MessagingTopic` to the exact value of `ROBLOX_MESSAGING_TOPIC`.
11. Set `AdminConfig.CommandSecret` to the exact value of `ROBLOX_COMMAND_SECRET`.
12. Publish the experience.

Do not place `ROBLOX_OPEN_CLOUD_API_KEY` anywhere in Roblox Studio. The API key belongs only on the machine running the Node.js bot.

## Generate a command secret

PowerShell:

```powershell
[Convert]::ToHexString(
  [Security.Cryptography.RandomNumberGenerator]::GetBytes(32)
).ToLower()
```

Linux or macOS:

```bash
openssl rand -hex 32
```

Place the generated value in:

```dotenv
ROBLOX_COMMAND_SECRET=your_generated_secret
```

And in `AdminConfig.lua`:

```lua
CommandSecret = "your_generated_secret",
```

## Test procedure

1. Publish the updated Roblox experience.
2. Start a private production server.
3. Join with a test account.
4. Run `/kick user:<test-account> reason:Bridge test`.
5. Confirm that the player is removed.
6. Rejoin and run a short temporary ban.
7. Confirm that Roblox blocks the account from rejoining.
8. Run `/unban` and confirm that access is restored.
9. Review both Discord log channels and the Roblox server output.

Ban APIs do not behave exactly like production in every Studio test mode. Use a private published experience for final verification.

## Troubleshooting

### The bridge never receives messages

- Confirm the experience is published.
- Confirm both sides use the exact same topic.
- Confirm the Open Cloud API key has `universe-messaging-service:publish`.
- Check Roblox server output for subscription failures.

### Messages are rejected with `signature mismatch`

- Ensure both command secrets are identical.
- Remove accidental spaces or quotes from `.env`.
- Republish the Roblox experience after changing `AdminConfig`.
- Restart the Node.js bot after changing `.env`.

### Messages are rejected as expired

- Ensure the VPS clock is synchronized.
- Keep `MaximumMessageAge` aligned with the bot's 30-second message lifetime.
- Do not queue or manually replay old payloads.

### Bans work but online players are not removed immediately

The persistent restriction and the live notification are separate operations. Check Messaging Service permissions, topic configuration, bridge subscription logs, and Roblox Messaging Service limits.

## Threat model

HMAC-SHA256 prevents a publisher that does not know the command secret from forging valid messages. Request expiration, nonces, and the processed-request cache reduce replay risk.

The command secret is still embedded in published server code. It is not replicated to normal clients, but collaborators with source access, a compromised creator account, or Roblox infrastructure access may recover it. Treat it as less protected than a secret stored only on your external server.

Rotate the command secret after a team member leaves, after an account compromise, or whenever unauthorized source access is suspected.

---

`PINGUS // Server bridge configured. Moderation online.`
