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
import { withFileLockSync } from '../../shared/fileLock';

const DATA_DIR = process.env.DATA_PATH || './data';
const JSON_DIR = path.join(DATA_DIR, 'json');
const FILE = path.join(JSON_DIR, 'api_keys.json');

/** A file that exists but does not parse throws: returning [] would let the next write wipe every key. */
function read(): any[] {
  if (!fs.existsSync(FILE)) return [];
  const rows = JSON.parse(fs.readFileSync(FILE, 'utf-8'));
  if (!Array.isArray(rows)) throw new Error('api_keys.json is not an array');
  return rows;
}
function write(rows: any[]): void {
  if (!fs.existsSync(JSON_DIR)) fs.mkdirSync(JSON_DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(rows, null, 2), 'utf-8');
  fs.renameSync(tmp, FILE);
}

function sameHash(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf-8'), Buffer.from(b, 'utf-8'));
}

export function hashKey(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function listKeys(guildId: string) {
  let rows: any[] = [];
  try { rows = read(); } catch (error) { console.error('apiKeys: unreadable key file', error); }
  return rows
    .filter(r => r.guild_id === guildId)
    .map(r => ({ id: r.id, name: r.name, prefix: r.prefix, created_at: r.created_at, last_used: r.last_used || null }));
}

export function createKey(guildId: string, name: string, actor: string): { id: string; key: string } {
  return withFileLockSync(FILE, () => createKeyLocked(guildId, name, actor));
}

function createKeyLocked(guildId: string, name: string, actor: string): { id: string; key: string } {
  const rows = read();
  const raw = 'vdb_' + crypto.randomBytes(24).toString('hex');
  const id = crypto.randomUUID();
  rows.push({
    id,
    guild_id: guildId,
    name: name || 'API key',
    key_hash: hashKey(raw),
    prefix: raw.slice(0, 12),
    created_by: actor,
    created_at: new Date().toISOString(),
    last_used: null
  });
  write(rows);
  return { id, key: raw };
}

export function revokeKey(guildId: string, id: string): boolean {
  return withFileLockSync(FILE, () => {
    const rows = read();
    const next = rows.filter(r => !(r.guild_id === guildId && r.id === id));
    write(next);
    return next.length !== rows.length;
  });
}

const LAST_USED_INTERVAL_MS = 60_000;

export function verifyKey(guildId: string, raw: string): boolean {
  if (!raw) return false;
  const h = hashKey(raw);
  let rows: any[];
  try { rows = read(); } catch (error) { console.error('apiKeys: unreadable key file', error); return false; }
  const row = rows.find(r => r.guild_id === guildId && sameHash(String(r.key_hash || ''), h));
  if (!row) return false;

  const now = Date.now();
  const previous = row.last_used ? Date.parse(row.last_used) : 0;
  if (!Number.isFinite(previous) || now - previous > LAST_USED_INTERVAL_MS) {
    try {
      // Re-read under the lock: writing the rows read above could bring back a key revoked in the meantime.
      withFileLockSync(FILE, () => {
        const fresh = read();
        const current = fresh.find(r => r.id === row.id);
        if (!current) return;
        current.last_used = new Date(now).toISOString();
        write(fresh);
      });
    } catch (error) {
      console.warn('apiKeys: could not persist last_used', error);
    }
  }

  return true;
}
