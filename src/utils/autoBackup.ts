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

const STAMP = /^\d{4}-\d{2}-\d{2}-\d{4}$/;

export function stampFor(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getUTCFullYear()}-${p(now.getUTCMonth() + 1)}-${p(now.getUTCDate())}-${p(now.getUTCHours())}${p(now.getUTCMinutes())}`;
}

export function backupRoot(dataPath: string): string {
  return path.join(dataPath, 'auto-backups');
}

export function createBackup(dataPath: string, now = new Date()): { name: string; files: number } | null {
  const source = path.join(dataPath, 'json');
  if (!fs.existsSync(source)) return null;

  const name = stampFor(now);
  const target = path.join(backupRoot(dataPath), name, 'json');
  fs.mkdirSync(target, { recursive: true, mode: 0o700 });

  let files = 0;
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
    fs.copyFileSync(path.join(source, entry.name), path.join(target, entry.name));
    files++;
  }
  return { name, files };
}

export function listBackups(dataPath: string): string[] {
  try {
    return fs.readdirSync(backupRoot(dataPath)).filter((n) => STAMP.test(n)).sort();
  } catch {
    return [];
  }
}

export function pruneBackups(dataPath: string, keep: number): string[] {
  const all = listBackups(dataPath);
  const drop = all.slice(0, Math.max(0, all.length - Math.max(1, keep)));
  for (const name of drop) fs.rmSync(path.join(backupRoot(dataPath), name), { recursive: true, force: true });
  return drop;
}
