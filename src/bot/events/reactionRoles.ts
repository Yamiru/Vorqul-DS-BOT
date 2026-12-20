/*!
 * Vorqul DS BOT
 * Author:  Yamiru
 * Email:   soulstrikedevs@gmail.com
 * Project: https://vorqul.com
 * Repo:    https://github.com/Yamiru/Vorqul-DS-BOT
 *
 * Copyright (c) Yamiru.com All rights reserved.
 * Proprietary software. Reading and running this file is permitted only as
 * stated in LICENSE. Copying, modification, and redistribution are prohibited.
 * Keep this header and LICENSE intact.
 */

import {
  Client,
  MessageReaction,
  PartialMessageReaction,
  User,
  PartialUser,
  PermissionFlagsBits
} from 'discord.js';
import { getDatabase } from '../../utils/database.js';
import { logger } from '../../utils/logger.js';
import { addSafeRole, getDangerousRolePermissions } from '../../utils/helpers.js';
import { GuildSettings } from '../../utils/models.js';

function emojiMatches(stored: string, reaction: MessageReaction | PartialMessageReaction): boolean {
  const s = (stored || '').trim();
  if (!s || s === 'select_menu' || s === 'button') return false;

  const custom = s.match(/^<a?:[\w~]+:(\d+)>$/);
  if (custom) return reaction.emoji.id === custom[1];
  if (/^\d+$/.test(s)) return reaction.emoji.id === s;
  return reaction.emoji.name === s;
}

async function verifyByReaction(reaction: MessageReaction | PartialMessageReaction, userId: string): Promise<boolean> {
  const guild = reaction.message.guild;
  if (!guild) return false;
  const settings: any = await GuildSettings.findOne({ guildId: guild.id });
  const v = settings?.verification;
  if (!v?.enabled || v.type !== 'reaction' || !v.messageId || v.messageId !== reaction.message.id) return false;
  if (!v.roleId || reaction.emoji.name !== String.fromCodePoint(0x2705)) return true;

  const member = await guild.members.fetch(userId);
  if (!member.roles.cache.has(v.roleId)) await addSafeRole(member, v.roleId);
  return true;
}

export default function registerReactionRoles(client: Client): void {
  const handle = async (
    reaction: MessageReaction | PartialMessageReaction,
    user: User | PartialUser,
    adding: boolean
  ) => {
    try {
      if (user.bot) return;

      if (reaction.partial) reaction = await reaction.fetch();
      const guild = reaction.message.guild;
      if (!guild) return;

      if (adding && await verifyByReaction(reaction, user.id)) return;

      const db = getDatabase();
      const rows = await db.find('reaction_roles_config', {
        guild_id: guild.id,
        message_id: reaction.message.id
      });
      if (!rows || rows.length === 0) return;

      const row = rows.find((r: any) => emojiMatches(r.emoji, reaction));
      if (!row || !row.role_id || row.role_id === 'placeholder') return;

      const me = guild.members.me;
      const role = guild.roles.cache.get(row.role_id);
      if (!role || !me?.permissions.has(PermissionFlagsBits.ManageRoles)) return;
      if (role.position >= me.roles.highest.position) {
        logger.warn(`[reactionRoles] Cannot manage role ${role.name} (${role.id}) - bot role is not above it.`);
        return;
      }
      if (getDangerousRolePermissions(role.permissions).length > 0) {
        logger.warn(`[reactionRoles] Refusing to grant ${role.name} (${role.id}) - role has sensitive permissions.`);
        return;
      }

      const member = await guild.members.fetch(user.id);
      if (adding) {
        if (!member.roles.cache.has(role.id)) await member.roles.add(role.id);
      } else {
        if (member.roles.cache.has(role.id)) await member.roles.remove(role.id);
      }
    } catch (error) {
      logger.error('Reaction roles error:', error as Error);
    }
  };

  client.on('messageReactionAdd', (reaction, user) => void handle(reaction, user, true));
  client.on('messageReactionRemove', (reaction, user) => void handle(reaction, user, false));
}
