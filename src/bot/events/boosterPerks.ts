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

import { Client, Events, GuildMember, PartialGuildMember, EmbedBuilder, TextChannel } from 'discord.js';
import { GuildSettings, UserData } from '../../utils/models.js';
import { logger } from '../../utils/logger.js';
import type { Event } from '../types.js';

const BOOSTER_COIN_BONUS = 1000;
const BOOSTER_XP_BONUS = 250;

const event: Event<typeof Events.GuildMemberUpdate> = {
  name: Events.GuildMemberUpdate,
  execute: async (_client: Client, oldMember: GuildMember | PartialGuildMember, newMember: GuildMember) => {
    try {
      if (newMember.user.bot) return;
      // A partial old member has no known boost state: treating it as "not boosting" paid the bonus on every update of an existing booster.
      if (oldMember.partial) return;
      const oldSince = oldMember.premiumSinceTimestamp;
      const newSince = newMember.premiumSinceTimestamp;

      // Trigger only when a member newly starts boosting
      if (oldSince || !newSince) return;

      const guildId = newMember.guild.id;
      await UserData.findOneAndUpdate(
        { odId: newMember.id, guildId },
        { $inc: { balance: BOOSTER_COIN_BONUS, xp: BOOSTER_XP_BONUS, totalXp: BOOSTER_XP_BONUS } },
        { upsert: true }
      );

      const settings = await GuildSettings.findOne({ guildId }).catch(() => null);
      const channelId =
        settings?.welcomeChannel ||
        settings?.modules?.welcome?.channel ||
        newMember.guild.systemChannelId;
      const ch = channelId ? (newMember.guild.channels.cache.get(channelId) as TextChannel | undefined) : undefined;
      if (ch && 'send' in ch) {
        await ch.send({
          embeds: [
            new EmbedBuilder()
              .setColor(0xf472b6)
              .setTitle('🚀 New Server Boost!')
              .setThumbnail(newMember.user.displayAvatarURL())
              .setDescription(
                `Thank you <@${newMember.id}> for boosting **${newMember.guild.name}**!\n` +
                `You received **+${BOOSTER_COIN_BONUS} coins**, **+${BOOSTER_XP_BONUS} XP**, and free \`/profile color\` customization!`
              ),
          ],
        }).catch(() => {});
      }
    } catch (error) {
      logger.debug('boosterPerks: failed', error);
    }
  },
};

export default event;
