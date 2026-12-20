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

// Cross-process (bot + dashboard) mutex for JSON files that both sides read-modify-write.
// Synchronous on purpose: the callers are synchronous read-modify-write sequences.
const held = new Map<string, number>();
const STALE_MS = 10_000;
const WAIT_MS = 5_000;

function sleep(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

export function withFileLockSync<T>(file: string, fn: () => T): T {
  const depth = held.get(file) || 0;
  if (depth > 0) {
    held.set(file, depth + 1);
    try { return fn(); } finally { held.set(file, depth); }
  }

  const lock = `${file}.lock`;
  const deadline = Date.now() + WAIT_MS;
  let fd: number | null = null;
  while (fd === null) {
    try {
      fd = fs.openSync(lock, 'wx');
    } catch (error: any) {
      if (error?.code !== 'EEXIST') break; // cannot lock (read-only dir etc.): run unlocked rather than fail
      try {
        if (Date.now() - fs.statSync(lock).mtimeMs > STALE_MS) fs.unlinkSync(lock); // crashed holder
      } catch { /* raced with the holder releasing it */ }
      if (Date.now() > deadline) break; // shortcut: give up waiting and proceed unlocked, never deadlock the bot
      sleep(15);
    }
  }

  held.set(file, 1);
  try {
    return fn();
  } finally {
    held.delete(file);
    if (fd !== null) {
      try { fs.closeSync(fd); } catch { /* ignore */ }
      try { fs.unlinkSync(lock); } catch { /* ignore */ }
    }
  }
}
