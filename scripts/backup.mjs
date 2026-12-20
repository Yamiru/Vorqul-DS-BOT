#!/usr/bin/env node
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

const dataPath = process.env.DATA_PATH || './data';
const root = path.join(dataPath, 'auto-backups');
const STAMP = /^\d{4}-\d{2}-\d{2}-\d{4}$/;

const names = () => {
  try {
    return fs.readdirSync(root).filter((n) => STAMP.test(n)).sort();
  } catch {
    return [];
  }
};

const [command, name, flag] = process.argv.slice(2);

if (command === 'list') {
  const all = names();
  if (all.length === 0) console.log(`No backups in ${root}`);
  for (const n of all) {
    const dir = path.join(root, n, 'json');
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).length : 0;
    console.log(`${n}  ${files} files`);
  }
  process.exit(0);
}

if (command === 'restore') {
  if (!name || !STAMP.test(name) || !names().includes(name)) {
    console.error('Give the name of a backup from "list", for example 2026-11-17-0400.');
    process.exit(1);
  }
  if (flag !== '--yes') {
    console.error(`This replaces the data in ${path.join(dataPath, 'json')} with backup ${name}.`);
    console.error('Stop the bot first. A copy of the current data is kept next to it. Add --yes to continue.');
    process.exit(1);
  }

  const source = path.join(root, name, 'json');
  const target = path.join(dataPath, 'json');
  const keep = path.join(dataPath, `json.before-restore-${Date.now()}`);

  if (fs.existsSync(target)) fs.cpSync(target, keep, { recursive: true });
  fs.mkdirSync(target, { recursive: true });
  let restored = 0;
  for (const file of fs.readdirSync(source)) {
    if (!file.endsWith('.json')) continue;
    fs.copyFileSync(path.join(source, file), path.join(target, file));
    restored++;
  }
  console.log(`Restored ${restored} files from ${name}. Previous data kept in ${keep}.`);
  process.exit(0);
}

console.log('Usage: node scripts/backup.mjs list | restore <name> --yes');
process.exit(1);
