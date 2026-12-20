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

const DAY_MS = 24 * 60 * 60 * 1000;

const days = (value: unknown, fallback: number): number =>
  Math.min(365, Math.max(1, Math.floor(Number(value)) || fallback));

/** Warnings that still count towards automatic punishments. The history itself is kept. */
export function activeWarnings<T extends { date: string | Date }>(warnings: T[], expiry: any, now: number): T[] {
  if (expiry?.enabled !== true) return warnings;
  const since = now - days(expiry.days, 90) * DAY_MS;
  return warnings.filter((w) => new Date(w.date).getTime() >= since);
}

export function autoCloseConfig(raw: any) {
  return {
    enabled: raw?.enabled === true,
    remindDays: days(raw?.remindDays, 3),
    closeDays: days(raw?.closeDays, 2),
  };
}

/**
 * `lastActivity` is the newest message from a person, `remindedAt` the newest
 * reminder from the bot (0 if none). A reply after the reminder starts over.
 */
export function idleAction(
  cfg: ReturnType<typeof autoCloseConfig>,
  lastActivity: number,
  remindedAt: number,
  now: number,
): 'none' | 'remind' | 'close' {
  if (!cfg.enabled) return 'none';
  if (remindedAt > lastActivity) return now - remindedAt >= cfg.closeDays * DAY_MS ? 'close' : 'none';
  return now - lastActivity >= cfg.remindDays * DAY_MS ? 'remind' : 'none';
}

export interface SupportRow {
  claimed_by?: string | null;
  created_at: string;
  closed_at?: string | null;
  first_response_at?: string | null;
  first_responder?: string | null;
  review_rating?: number;
}

const average = (values: number[]): number | null =>
  values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;

const minutes = (from: string, to?: string | null): number | null => {
  if (!to) return null;
  const span = new Date(to).getTime() - new Date(from).getTime();
  return span >= 0 ? span / 60_000 : null;
};

const numbers = (values: (number | null)[]): number[] => values.filter((v): v is number => v !== null);

function summary(rows: SupportRow[]) {
  const ratings = rows.map((r) => Number(r.review_rating) || 0).filter((r) => r > 0);
  return {
    firstResponseMinutes: average(numbers(rows.map((r) => minutes(r.created_at, r.first_response_at)))),
    resolutionMinutes: average(numbers(rows.map((r) => minutes(r.created_at, r.closed_at)))),
    rating: average(ratings),
    reviews: ratings.length,
  };
}

/** Times and ratings overall and per staff member (the one who claimed, else who answered first). */
export function supportStats(rows: SupportRow[]) {
  const byStaff = new Map<string, SupportRow[]>();
  for (const row of rows) {
    const id = row.claimed_by || row.first_responder;
    if (!id) continue;
    byStaff.set(id, [...(byStaff.get(id) || []), row]);
  }
  return {
    total: rows.length,
    ...summary(rows),
    staff: [...byStaff]
      .map(([id, own]) => ({ id, handled: own.length, ...summary(own) }))
      .sort((a, b) => b.handled - a.handled)
      .slice(0, 10),
  };
}

export type IdNames = Record<string, string>;

/**
 * Moves settings to another server: a channel or role id of the old server
 * becomes the id with the same name on the new one, or is dropped if there is none.
 * Other ids (users, messages) are left alone.
 */
export function remapIds(value: unknown, from: IdNames, to: IdNames): any {
  const target = new Map(Object.entries(to).map(([id, name]) => [name, id]));
  const map = (id: string) => (Object.hasOwn(from, id) ? target.get(from[id]) || '' : id);
  const walk = (node: any): any => {
    if (typeof node === 'string') {
      if (Object.hasOwn(from, node)) return map(node);
      return node.replace(/<(#|@&)(\d{15,25})>/g, (whole, kind, id) => (map(id) ? `<${kind}${map(id)}>` : whole));
    }
    if (Array.isArray(node)) return node.map(walk).filter((item) => item !== '');
    if (node && typeof node === 'object') {
      return Object.fromEntries(Object.entries(node).map(([key, item]) => [map(key), walk(item)]).filter(([key]) => key !== ''));
    }
    return node;
  };
  return walk(value);
}
