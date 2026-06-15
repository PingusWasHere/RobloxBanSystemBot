import * as ban from './moderation/ban.js';
import * as caseCommand from './moderation/case.js';
import * as history from './moderation/history.js';
import * as kick from './moderation/kick.js';
import * as robloxUser from './moderation/roblox-user.js';
import * as sanctionCancel from './moderation/sanction-cancel.js';
import * as sanctionEdit from './moderation/sanction-edit.js';
import * as sanctions from './moderation/sanctions.js';
import * as unban from './moderation/unban.js';
import * as ping from './system/ping.js';
import * as status from './system/status.js';

export const commands = [
  ban,
  unban,
  kick,
  caseCommand,
  history,
  sanctions,
  robloxUser,
  sanctionEdit,
  sanctionCancel,
  status,
  ping,
];

export const commandsByName = new Map(commands.map((command) => [command.data.name, command]));
