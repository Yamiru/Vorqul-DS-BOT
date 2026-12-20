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

const recordLocks = new Map<string, Promise<void>>();

/** Runs tasks with the same key one after another (in-process only). */
export function withRecordLock<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = recordLocks.get(key) || Promise.resolve();
  const result = previous.then(task, task);
  const cleanup = result.then(
    () => {},
    () => {}
  );
  recordLocks.set(key, cleanup);
  cleanup.finally(() => {
    if (recordLocks.get(key) === cleanup) recordLocks.delete(key);
  });
  return result;
}
