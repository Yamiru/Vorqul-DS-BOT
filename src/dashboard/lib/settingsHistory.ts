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
import crypto from 'crypto';
import { changedKeys, pruneHistory, snapshotKeys, type HistoryEntry } from '../../shared/panelAccess';

const FILE = path.join(process.env.DATA_PATH || './data', 'json', 'settings_history.json');

function read(): HistoryEntry[] {
  try {
    const rows = JSON.parse(fs.readFileSync(FILE, 'utf-8'));
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function write(rows: HistoryEntry[]): void {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(rows), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmp, FILE);
}

export function recordSettingsChange(guildId: string, actor: string, before: Record<string, unknown>, after: Record<string, unknown>): void {
  try {
    const keys = changedKeys(before, after);
    if (keys.length === 0) return;
    const entry: HistoryEntry = {
      id: crypto.randomBytes(6).toString('hex'),
      guild_id: guildId,
      actor: actor || 'unknown',
      at: new Date().toISOString(),
      keys,
      before: snapshotKeys(before, keys)
    };
    write(pruneHistory([...read(), entry], guildId));
  } catch (error) {
    console.debug('settingsHistory: suppressed error', error);
  }
}

export function listSettingsHistory(guildId: string): Omit<HistoryEntry, 'before'>[] {
  return read()
    .filter((r) => r.guild_id === guildId)
    .reverse()
    .map(({ id, guild_id, actor, at, keys }) => ({ id, guild_id, actor, at, keys }));
}

export function getSettingsHistoryEntry(guildId: string, id: string): HistoryEntry | null {
  return read().find((r) => r.guild_id === guildId && r.id === id) || null;
}
