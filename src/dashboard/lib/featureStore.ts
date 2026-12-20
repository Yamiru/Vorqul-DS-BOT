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
import { getMysqlPool } from './tables';

// Small tables the bot keeps outside guild_settings (join guard, QOTD, level roles, role persistence).
// The panel reads and writes them straight in the JSON files or MySQL, like the teams route does.

export type Row = Record<string, any>;
const isMysql = () => (process.env.DATABASE_TYPE || '').toLowerCase() === 'mysql';
const jsonFile = (table: string) => path.join(process.env.DATA_PATH || './data', 'json', `${table}.json`);

// Only these tables and columns may be touched.
export const FEATURE_TABLES: Record<string, string[]> = {
  join_guard_configs: ['enabled', 'log_channel_id', 'min_age_days', 'require_avatar'],
  qotd_configs: ['channel_id', 'enabled', 'hour', 'create_thread'],
  feature_toggles: ['feature', 'enabled', 'updated_at'],
  level_roles: ['level', 'role_id', 'remove_previous'],
  forum_rules: ['channel_id', 'auto_tags', 'stale_days']
};

function readJson(table: string): Row[] {
  const file = jsonFile(table);
  if (!fs.existsSync(file)) return [];
  const rows = JSON.parse(fs.readFileSync(file, 'utf-8'));
  // A file that does not parse throws: returning [] would let the next write wipe every guild's rows.
  if (!Array.isArray(rows)) throw new Error(`${table}.json is not an array`);
  return rows;
}

function writeJson(table: string, rows: Row[]): void {
  const file = jsonFile(table);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(rows, null, 2), 'utf-8');
  fs.renameSync(tmp, file);
}

function check(table: string, row: Row): Row {
  const allowed = FEATURE_TABLES[table];
  if (!allowed) throw new Error(`Unknown table: ${table}`);
  const clean: Row = {};
  for (const col of allowed) if (col in row) clean[col] = row[col];
  return clean;
}

export async function readGuildRows(table: string, guildId: string): Promise<Row[]> {
  if (!FEATURE_TABLES[table]) throw new Error(`Unknown table: ${table}`);
  if (isMysql()) {
    const [rows] = await getMysqlPool().execute(`SELECT * FROM ${table} WHERE guild_id = ?`, [guildId]);
    return rows as Row[];
  }
  return readJson(table).filter((r) => r.guild_id === guildId);
}

/**
 * Replace this guild's rows (or only those matching `scope`, for tables that hold several kinds of row)
 * with `rows`. A single-row config passes one row; level roles pass the whole list.
 */
export async function replaceGuildRows(table: string, guildId: string, rows: Row[], scope?: Row): Promise<void> {
  const cleaned = rows.map((r) => check(table, r));
  const inScope = (r: Row) => r.guild_id === guildId && (!scope || Object.entries(scope).every(([k, v]) => r[k] === v));

  if (isMysql()) {
    const conn = await getMysqlPool().getConnection();
    try {
      await conn.beginTransaction();
      const where = scope
        ? ` AND ${Object.keys(scope)
            .map((k) => `${k} = ?`)
            .join(' AND ')}`
        : '';
      await conn.execute(`DELETE FROM ${table} WHERE guild_id = ?${where}`, [guildId, ...Object.values(scope || {})]);
      for (const r of cleaned) {
        const full = { guild_id: guildId, ...(scope || {}), ...r };
        const cols = Object.keys(full);
        await conn.execute(
          `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
          cols.map((c) => (typeof full[c] === 'boolean' ? (full[c] ? 1 : 0) : full[c] && typeof full[c] === 'object' ? JSON.stringify(full[c]) : full[c]))
        );
      }
      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
    return;
  }

  const all = readJson(table);
  const kept = all.filter((r) => !inScope(r));
  let nextId = all.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
  const created = cleaned.map((r) => ({ id: nextId++, guild_id: guildId, ...(scope || {}), ...r }));
  writeJson(table, [...kept, ...created]);
}
