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

import { CronJob } from 'cron';
import { logger } from '../../utils/logger.js';
import { createBackup, pruneBackups } from '../../utils/autoBackup.js';

let job: CronJob | null = null;

export function initAutoBackup(): void {
  if ((process.env.AUTO_BACKUP || 'true').toLowerCase() === 'false') {
    logger.info('Automatic backups are off (AUTO_BACKUP=false)');
    return;
  }
  if (job) return;

  const dataPath = process.env.DATA_PATH || './data';
  const keep = Math.max(1, parseInt(process.env.BACKUP_KEEP || '7', 10) || 7);

  job = new CronJob('0 4 * * *', () => {
    try {
      const made = createBackup(dataPath);
      if (!made) return;
      const removed = pruneBackups(dataPath, keep);
      logger.info(`Backup ${made.name}: ${made.files} files${removed.length ? `, removed ${removed.length} old` : ''}`);
    } catch (error) {
      logger.warn(`Automatic backup failed: ${(error as Error)?.message || error}`);
    }
  });
  job.start();
  logger.info(`Automatic backups on: daily at 04:00, keeping ${keep}`);
}
