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

export function readVersion(): string {
  try {
    const v = fs.readFileSync(path.join(process.cwd(), '.version'), 'utf-8').trim();
    if (v) return v;
  } catch {
    /* vorqul */
  }
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf-8'));
    if (pkg?.version) return String(pkg.version);
  } catch {
    /* vorqul */
  }
  return '2.0.0';
}
