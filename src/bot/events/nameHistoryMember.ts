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

import { Client, Events, GuildMember, PartialGuildMember } from 'discord.js';
import { NameHistory } from '../../utils/models.js';
import { logger } from '../../utils/logger.js';
import type { Event } from '../types.js';

const event: Event<typeof Events.GuildMemberUpdate> = {
  name: Events.GuildMemberUpdate,
  execute: async (_client: Client, oldMember: GuildMember | PartialGuildMember, newMember: GuildMember) => {
    try {
      if (newMember.user.bot) return;

      // An uncached old member has no known nickname: comparing against null logged a false change on every update.
      if (oldMember.partial) return;
      const oldNick = oldMember.nickname ?? null;
      const newNick = newMember.nickname ?? null;

      if (oldNick !== newNick) {
        await NameHistory.add({
          guildId: newMember.guild.id,
          userId: newMember.id,
          type: 'nickname',
          value: newNick
        });
      }
    } catch (error) {
      logger.error('Error in nameHistoryMember event:', error as Error);
    }
  }
};

export default event;
