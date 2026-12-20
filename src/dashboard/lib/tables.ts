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
import mysql from 'mysql2/promise';
import { mysqlSecurity } from '../../shared/mysqlSecurity';

const JSON_DIR = path.join(process.env.DATA_PATH || './data', 'json');

const TABLES = new Set([
  'analytics_daily', 'analytics_hourly', 'analytics_channels', 'analytics_users', 'analytics_commands',
  'analytics_roles', 'mod_logs', 'warnings', 'tickets', 'user_data', 'orders', 'server_events', 'teams'
]);

let pool: mysql.Pool | null = null;

export function getMysqlPool(): mysql.Pool {
  pool ??= mysql.createPool({
    host: process.env.DB_HOST || process.env.MYSQL_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || process.env.MYSQL_PORT || '3306'),
    user: process.env.DB_USER || process.env.MYSQL_USER || 'root',
    password: process.env.DB_PASSWORD || process.env.MYSQL_PASSWORD || '',
    database: process.env.DB_NAME || process.env.MYSQL_DATABASE || 'vorqul',
    connectionLimit: 4,
    charset: 'utf8mb4',
    timezone: 'Z',
    dateStrings: false,
    ...mysqlSecurity()
  });
  return pool;
}

const mysqlPool = getMysqlPool;

export async function loadRows(table: string, guildId: string): Promise<any[]> {
  if (!TABLES.has(table)) throw new Error(`Unknown table: ${table}`);
  try {
    if ((process.env.DATABASE_TYPE || '').toLowerCase() === 'mysql') {
      const [rows] = await mysqlPool().execute(`SELECT * FROM ${table} WHERE guild_id = ?`, [guildId]);
      return (rows as any[]).map(row => Object.fromEntries(
        Object.entries(row).map(([key, value]) => [key, value instanceof Date ? value.toISOString() : value])
      ));
    }
    const file = path.join(JSON_DIR, `${table}.json`);
    if (!fs.existsSync(file)) return [];
    return JSON.parse(fs.readFileSync(file, 'utf-8')).filter((row: any) => row.guild_id === guildId);
  } catch (error) {
    console.error(`Could not read ${table}:`, error);
    return [];
  }
}
