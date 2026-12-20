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

import { getDatabase } from '../../utils/database.js';
import { UserData, ActivityStreak } from '../../utils/models.js';
import { logger } from '../../utils/logger.js';
import { withLock } from '../../utils/moderation.js';

export interface AchievementDef {
  id: string;
  emoji: string;
  name: string;
  description: string;
  reward: number;
  check: (ctx: AchievementStats) => boolean;
}

export interface AchievementStats {
  messages: number;
  level: number;
  streak: number;
  reputation: number;
  totalWealth: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_msg',
    emoji: '💬',
    name: 'First Steps',
    description: 'Send your first message on the server',
    reward: 50,
    check: (s) => s.messages >= 1,
  },
  {
    id: 'chatter_100',
    emoji: '🗣️',
    name: 'Chatterbox',
    description: 'Send 100 messages',
    reward: 250,
    check: (s) => s.messages >= 100,
  },
  {
    id: 'chatter_1000',
    emoji: '👑',
    name: 'Server Legend',
    description: 'Send 1,000 messages',
    reward: 1000,
    check: (s) => s.messages >= 1000,
  },
  {
    id: 'level_10',
    emoji: '⭐',
    name: 'Rising Star',
    description: 'Reach Level 10',
    reward: 500,
    check: (s) => s.level >= 10,
  },
  {
    id: 'level_25',
    emoji: '🌟',
    name: 'Veteran',
    description: 'Reach Level 25',
    reward: 1500,
    check: (s) => s.level >= 25,
  },
  {
    id: 'streak_7',
    emoji: '🔥',
    name: 'Dedicated',
    description: 'Reach a 7-day activity streak',
    reward: 350,
    check: (s) => s.streak >= 7,
  },
  {
    id: 'rep_10',
    emoji: '💖',
    name: 'Beloved',
    description: 'Earn 10 reputation points',
    reward: 400,
    check: (s) => s.reputation >= 10,
  },
  {
    id: 'rich_10k',
    emoji: '💎',
    name: 'High Roller',
    description: 'Hold 10,000+ coins in wallet and bank',
    reward: 500,
    check: (s) => s.totalWealth >= 10_000,
  },
];

const BADGE_MAP = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export function getAchievementDef(id: string): AchievementDef | undefined {
  return BADGE_MAP.get(id);
}

/**
 * Checks which achievements the user qualifies for, unlocks any missing ones,
 * and awards their coin bonus atomically.
 */
export async function syncUserAchievements(
  guildId: string,
  userId: string,
  preloadedUser?: any
): Promise<AchievementDef[]> {
  try {
    const db = getDatabase();
    const user = preloadedUser || (await UserData.findOne({ odId: userId, guildId }));
    if (!user) return [];

    const streakDoc = await ActivityStreak.findOne({ guildId, odId: userId }).catch(() => null);
    const stats: AchievementStats = {
      messages: Number(user.messages) || 0,
      level: Number(user.level) || 1,
      streak: Number(streakDoc?.currentStreak) || 0,
      reputation: Number(user.reputation) || 0,
      totalWealth: (Number(user.balance) || 0) + (Number(user.bank) || 0),
    };

    // JSON storage does not reject duplicate inserts, so two parallel syncs would each pay the reward.
    const newlyUnlocked = await withLock(`achievements:${guildId}:${userId}`, async () => {
      const existingRows = await db.find<{ badge_id: string }>('user_badges', {
        guild_id: guildId,
        user_id: userId,
      });
      const owned = new Set(existingRows.map((r) => r.badge_id));
      const newlyUnlocked: AchievementDef[] = [];
      let totalReward = 0;

      for (const def of ACHIEVEMENTS) {
        if (owned.has(def.id)) continue;
        if (!def.check(stats)) continue;
        try {
          await db.insert('user_badges', {
            guild_id: guildId,
            user_id: userId,
            badge_id: def.id,
            unlocked_at: new Date().toISOString(),
          });
          owned.add(def.id);
          newlyUnlocked.push(def);
          totalReward += def.reward;
        } catch {
          // Ignore duplicate insert under concurrent sync
        }
      }

      if (totalReward > 0) {
        await UserData.findOneAndUpdate(
          { odId: userId, guildId },
          { $inc: { balance: totalReward } },
          { upsert: true }
        );
      }

      return newlyUnlocked;
    });

    return newlyUnlocked;
  } catch (error) {
    logger.debug('achievements: sync failed', error);
    return [];
  }
}

export async function getUserBadges(guildId: string, userId: string): Promise<AchievementDef[]> {
  const rows = await getDatabase().find<{ badge_id: string }>('user_badges', {
    guild_id: guildId,
    user_id: userId,
  });
  return rows
    .map((r) => BADGE_MAP.get(r.badge_id))
    .filter((d): d is AchievementDef => Boolean(d));
}
