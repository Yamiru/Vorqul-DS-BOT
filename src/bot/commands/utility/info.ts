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

import userinfo from './parts/userinfo.js';
import serverinfo from './parts/serverinfo.js';
import avatar from './parts/avatar.js';
import membercount from './parts/membercount.js';
import serverhealth from './parts/serverhealth.js';
import names from './parts/names.js';
import ping from './parts/ping.js';

const command: Command = buildCommandGroup({
  name: 'info',
  description: 'Information about users, the server and the bot',
  category: 'utility',
  children: [
    { command: userinfo, as: 'user' },
    { command: serverinfo, as: 'server' },
    avatar,
    { command: membercount, as: 'members' },
    names,
    { command: serverhealth, as: 'health' },
    ping,
  ],
});

export default command;
