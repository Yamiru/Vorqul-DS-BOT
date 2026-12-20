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

// npm run db:check  /  npm run db:repair   (uses DATABASE_TYPE and the DB_* variables from .env)
import fs from 'fs';
import path from 'path';
import { mysqlSecurity } from '../src/shared/mysqlSecurity.js';
import { checkDatabase, repairDatabase, jsonStore, mysqlStore, type Store } from '../src/shared/dbCheck.js';

if (fs.existsSync('.env')) process.loadEnvFile('.env');
const type = (process.env.DATABASE_TYPE || 'json').toLowerCase();
const dataPath = process.env.DATA_PATH || './data';
let close = async () => {};

async function open(): Promise<Store> {
  if (type === 'mysql') {
    const mysql = (await import('mysql2/promise')).default;
    const pool = mysql.createPool({
      host: process.env.DB_HOST || process.env.MYSQL_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || process.env.MYSQL_PORT || '3306'),
      user: process.env.DB_USER || process.env.MYSQL_USER || 'root',
      password: process.env.DB_PASSWORD || process.env.MYSQL_PASSWORD || '',
      database: process.env.DB_NAME || process.env.MYSQL_DATABASE || 'vorqul',
      connectionLimit: 2,
      ...mysqlSecurity()
    });
    close = () => pool.end();
    return mysqlStore(pool);
  }
  // The bot runs 'sqlite' as JSON storage, so it is checked as JSON here too.
  return jsonStore(path.join(dataPath, 'json'));
}

const store = await open();
try {
  const print = (issues: Array<{ table: string; kind: string; count: number; detail: string; fixable: boolean }>) =>
    issues.forEach((i) => console.log(`  ${i.fixable ? 'fixable ' : 'MANUAL  '} ${i.table}: ${i.kind} x${i.count} - ${i.detail}`));
  if (process.argv.includes('--repair')) {
    const r = await repairDatabase(store, dataPath);
    console.log(`Repaired ${r.fixed.length} kind(s) of problems. ${r.remaining.length} left.`);
    if (r.snapshot) console.log(`Copy of the changed rows: ${r.snapshot}`);
    print(r.remaining);
    process.exitCode = r.remaining.some((i) => i.fixable) ? 1 : 0;
  } else {
    const r = await checkDatabase(store);
    console.log(`${r.backend}: ${r.tables} tables, ${r.rows} rows, ${r.issues.length} kind(s) of problems.`);
    print(r.issues);
    process.exitCode = r.issues.length ? 1 : 0;
  }
} finally {
  await close();
}
