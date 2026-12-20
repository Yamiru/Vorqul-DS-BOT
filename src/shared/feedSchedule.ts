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

import fs from 'fs';
import path from 'path';
import { withFileLockSync } from './fileLock.js';
import type { RssItem } from './rssFeed.js';

export type FeedMode = 'new' | 'interval' | 'daily';

export interface FeedConfig {
  url: string;
  channel: string;
  enabled?: boolean;
  mode?: FeedMode;
  interval?: number;
  time?: string;
  repeat?: boolean;
  mention?: string;
  message?: string;
  lastPosted?: string;
}

export interface FeedState {
  seen: string[] | null;
  lastRun?: string;
  lastDay?: string;
}

export const CHECK_MINUTES = 5;
const MAX_POSTS = 5;
const DAILY_WINDOW_MINUTES = 60;

export function localClock(now: Date, timeZone: string): { day: string; minutes: number } {
  let parts: Intl.DateTimeFormatPart[];
  const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  try {
    parts = new Intl.DateTimeFormat('en-US', { ...options, timeZone }).formatToParts(now);
  } catch {
    parts = new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).formatToParts(now);
  }
  const part = (type: string) => parts.find((p) => p.type === type)?.value || '0';
  return { day: `${part('year')}-${part('month')}-${part('day')}`, minutes: Number(part('hour')) * 60 + Number(part('minute')) };
}

export function isDue(feed: FeedConfig, state: FeedState | undefined, now: Date, timeZone: string): boolean {
  if (!state) return true;
  const every = feed.mode === 'interval' ? Math.max(CHECK_MINUTES, Number(feed.interval) || 60) : CHECK_MINUTES;
  const waited = !state.lastRun || now.getTime() - Date.parse(state.lastRun) >= every * 60_000 - 30_000;
  if (!waited) return false;
  if (feed.mode !== 'daily' || state.seen === null) return true;
  const [hours, minutes] = String(feed.time || '09:00').split(':').map(Number);
  const clock = localClock(now, timeZone);
  const late = clock.minutes - (hours * 60 + (minutes || 0));
  return late >= 0 && late < DAILY_WINDOW_MINUTES && state.lastDay !== clock.day;
}

export function planFeed(feed: FeedConfig, state: FeedState | undefined, items: RssItem[], now: Date, timeZone: string): { post: RssItem[]; state: FeedState } {
  const lastRun = now.toISOString();
  if (items.length === 0) return { post: [], state: { ...state, seen: state?.seen ?? null, lastRun } };

  const ids = items.map((item) => item.id);
  let seen = state?.seen ?? null;
  if (!seen && feed.lastPosted && ids.includes(feed.lastPosted)) seen = ids.slice(ids.indexOf(feed.lastPosted));
  if (!seen) return { post: [], state: { seen: ids, lastRun } };

  const known = new Set(seen);
  const post = items.filter((item) => !known.has(item.id)).slice(0, MAX_POSTS).reverse();
  if (post.length === 0 && feed.repeat && (feed.mode === 'interval' || feed.mode === 'daily')) post.push(items[0]);

  return {
    post,
    state: {
      seen: [...new Set([...ids, ...seen])].slice(0, 100),
      lastRun,
      lastDay: feed.mode === 'daily' ? localClock(now, timeZone).day : state?.lastDay
    }
  };
}

export function feedMessage(feed: FeedConfig): { content?: string; roles: string[] } {
  const role = /^\d{5,25}$/.test(feed.mention || '') ? feed.mention! : '';
  const content = [role ? `<@&${role}>` : '', String(feed.message || '').slice(0, 1500)].filter(Boolean).join(' ');
  return { content: content || undefined, roles: role ? [role] : [] };
}

const stateFile = () => path.join(process.env.DATA_PATH || './data', 'json', 'feed_state.json');

export const feedKey = (guildId: string, feed: FeedConfig) => `${guildId}|${feed.channel}|${feed.url}`;

function readStates(): Record<string, FeedState> {
  try {
    return JSON.parse(fs.readFileSync(stateFile(), 'utf-8'));
  } catch {
    return {};
  }
}

export function readFeedState(key: string): FeedState | undefined {
  return readStates()[key];
}

export function writeFeedState(key: string, state: FeedState): void {
  const file = stateFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  // The bot and the dashboard (force send) both write this file: read and write under one lock.
  withFileLockSync(file, () => {
    fs.writeFileSync(tmp, JSON.stringify({ ...readStates(), [key]: state }), 'utf-8');
    fs.renameSync(tmp, file);
  });
}
