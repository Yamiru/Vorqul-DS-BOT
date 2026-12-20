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

import balance from './parts/balance.js';
import bank from './parts/bank.js';
import daily from './parts/daily.js';
import heist from './parts/heist.js';
import market from './parts/market.js';
import pay from './parts/pay.js';
import rob from './parts/rob.js';
import shop from './parts/shop.js';
import work from './parts/work.js';

const command: Command = buildCommandGroup({
  name: 'economy',
  description: 'Coins, bank, shop, work, heists',
  category: 'economy',
  children: [balance, bank, daily, work, pay, shop, market, rob, heist],
});

export default command;
