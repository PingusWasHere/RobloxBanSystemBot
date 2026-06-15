import { PermissionFlagsBits } from 'discord.js';

import { PERMISSIONS_BY_COMMAND } from '../config/constants.js';

export class PermissionService {
  constructor(config) {
    this.config = config;
  }

  hasCommandPermission(member, commandName, guildId) {
    if (!member || guildId !== this.config.discord.guildId) return false;
    if (
      this.config.discord.allowAdministrators &&
      member.permissions?.has(PermissionFlagsBits.Administrator)
    ) {
      return true;
    }

    const allowedGroups = PERMISSIONS_BY_COMMAND[commandName] ?? [];
    const memberRoleIds = new Set(member.roles?.cache?.keys?.() ?? member.roles ?? []);
    return allowedGroups.some((group) =>
      this.config.discord.roles[group].some((roleId) => memberRoleIds.has(roleId)),
    );
  }

  canViewInternalNotes(member, guildId) {
    return (
      this.hasCommandPermission(member, 'case', guildId) &&
      (this.hasAnyRole(member, ['admin', 'moderator']) ||
        (this.config.discord.allowAdministrators &&
          member.permissions?.has(PermissionFlagsBits.Administrator)))
    );
  }

  hasAnyRole(member, groups) {
    const roleIds = new Set(member.roles?.cache?.keys?.() ?? member.roles ?? []);
    return groups.some((group) =>
      this.config.discord.roles[group].some((roleId) => roleIds.has(roleId)),
    );
  }
}
