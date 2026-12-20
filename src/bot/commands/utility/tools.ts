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

import { buildCommandGroup } from '../../modules/commandGroup.js';
import type { Command } from '../../types.js';

import reminder from './parts/reminder.js';
import schedule from './parts/schedule.js';
import tags from './parts/tags.js';
import sticky from './parts/sticky.js';
import say from './parts/say.js';
import announce from './parts/announce.js';
import backup from './parts/backup.js';
import wiki from './parts/wiki.js';
import mcstatus from './parts/mcstatus.js';

const command: Command = buildCommandGroup({
  name: 'tools',
  description: 'Reminders, tags, sticky messages, backups and other tools',
  category: 'utility',
  children: [reminder, schedule, tags, sticky, say, announce, wiki, mcstatus, backup],
});

export default command;
