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

import path from 'path';
import { getMysqlPool } from './tables';
import { jsonStore, mysqlStore, type Store } from '../../shared/dbCheck';

export const dataPath = () => process.env.DATA_PATH || './data';

/** The store for whatever the panel reads from. SQLite is not used by the panel, only by the bot. */
export function openStore(): Store | null {
  const type = (process.env.DATABASE_TYPE || 'json').toLowerCase();
  if (type === 'mysql') return mysqlStore(getMysqlPool() as any);
  if (type === 'json') return jsonStore(path.join(dataPath(), 'json'));
  return null;
}
