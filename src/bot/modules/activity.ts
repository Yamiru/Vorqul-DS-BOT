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

import { ActivityStreak, UserData, UserQuest } from '../../utils/models.js';
import { logger } from '../../utils/logger.js';

export interface QuestDefinition {
  id: string;
  name: string;
  description: string;
  goal: number;
  reward: { coins: number; xp: number };
}

export const DAILY_QUESTS: QuestDefinition[] = [
  { id: 'messages', name: 'Chat Champion', description: 'Send 30 messages', goal: 30, reward: { coins: 50, xp: 100 } },
  { id: 'reactions', name: 'React Master', description: 'Add 10 reactions', goal: 10, reward: { coins: 25, xp: 50 } },
  { id: 'voice', name: 'Voice Warrior', description: 'Spend 10 minutes in voice', goal: 10, reward: { coins: 75, xp: 150 } },
  { id: 'commands', name: 'Bot Friend', description: 'Use 5 bot commands', goal: 5, reward: { coins: 30, xp: 60 } }
];

export const WEEKLY_QUESTS: QuestDefinition[] = [
  { id: 'messages_weekly', name: 'Chat Legend', description: 'Send 200 messages', goal: 200, reward: { coins: 500, xp: 1000 } },
  { id: 'invites', name: 'Community Builder', description: 'Invite 2 new members', goal: 2, reward: { coins: 300, xp: 600 } },
  { id: 'voice_weekly', name: 'Voice Champion', description: 'Spend 60 minutes in voice', goal: 60, reward: { coins: 400, xp: 800 } },
  { id: 'daily_streak', name: 'Dedicated', description: 'Claim daily reward 5 times', goal: 5, reward: { coins: 250, xp: 500 } }
];

export const STREAK_REWARDS = [
  { days: 7, coins: 500, xp: 100 },
  { days: 14, coins: 1000, xp: 250 },
  { days: 30, coins: 2500, xp: 500 },
  { days: 60, coins: 5000, xp: 1000 },
  { days: 90, coins: 10000, xp: 2000 }
];

export function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  d.setDate(d.getDate() - day + (day === 0 ? -6 : 1));
  d.setHours(0, 0, 0, 0);
  return d;
}

const queues = new Map<string, Promise<unknown>>();

function inOrder<T>(key: string, task: () => Promise<T>): Promise<T> {
  const next = (queues.get(key) || Promise.resolve()).catch(() => {}).then(task);
  queues.set(key, next);
  next.catch(() => {}).finally(() => { if (queues.get(key) === next) queues.delete(key); });
  return next;
}

async function currentQuests(guildId: string, odId: string, now: Date): Promise<any> {
  const doc = (await UserQuest.findOne({ guildId, odId })) || (await UserQuest.create({ guildId, odId }));
  let changed = false;
  if (!doc.lastDailyReset || doc.lastDailyReset.toDateString() !== now.toDateString()) {
    doc.dailyProgress = {};
    doc.lastDailyReset = now;
    changed = true;
  }
  if (!doc.lastWeeklyReset || doc.lastWeeklyReset < getWeekStart(now)) {
    doc.weeklyProgress = {};
    doc.lastWeeklyReset = now;
    changed = true;
  }
  if (changed) await doc.save();
  return doc;
}

export function loadQuests(guildId: string, odId: string, now = new Date()): Promise<any> {
  return inOrder(`quest:${guildId}:${odId}`, () => currentQuests(guildId, odId, now));
}

export async function recordQuest(guildId: string, odId: string, ids: string[], amount = 1): Promise<void> {
  if (amount <= 0) return;
  try {
    await inOrder(`quest:${guildId}:${odId}`, async () => {
      const doc = await currentQuests(guildId, odId, new Date());
      let changed = false;
      for (const id of ids) {
        const daily = DAILY_QUESTS.find(q => q.id === id);
        const quest = daily || WEEKLY_QUESTS.find(q => q.id === id);
        if (!quest) continue;
        const progress = daily ? doc.dailyProgress : doc.weeklyProgress;
        const done = progress[id] || 0;
        if (done >= quest.goal) continue;
        progress[id] = Math.min(quest.goal, done + amount);
        changed = true;
      }
      if (changed) await doc.save();
    });
  } catch (error) {
    logger.debug('activity: quest progress not saved', error as Error);
  }
}

function dayKey(value: Date | string): string {
  if (!(value instanceof Date)) return String(value).slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

const countedToday = new Map<string, string>();

export async function touchStreak(guildId: string, odId: string, now = new Date()): Promise<void> {
  const key = `streak:${guildId}:${odId}`;
  const today = dayKey(now);
  if (countedToday.get(key) === today) return;
  try {
    await inOrder(key, async () => {
      const streak = (await ActivityStreak.findOne({ guildId, odId })) || (await ActivityStreak.create({ guildId, odId }));
      const last = streak.lastActiveDate ? dayKey(streak.lastActiveDate) : '';
      if (last !== today) {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        streak.currentStreak = last === dayKey(yesterday) ? streak.currentStreak + 1 : 1;
        streak.longestStreak = Math.max(streak.longestStreak || 0, streak.currentStreak);
        streak.totalActiveDays = (streak.totalActiveDays || 0) + 1;
        streak.lastActiveDate = today;
        await streak.save();
        const reward = STREAK_REWARDS.find(r => r.days === streak.currentStreak);
        if (reward) {
          await UserData.findOneAndUpdate(
            { odId, guildId },
            { $inc: { balance: reward.coins, xp: reward.xp, totalXp: reward.xp } },
            { upsert: true }
          );
        }
      }
      countedToday.set(key, today);
    });
  } catch (error) {
    logger.debug('activity: streak not saved', error as Error);
  }
}
