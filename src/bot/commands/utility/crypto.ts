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

import crypto from './parts/crypto.js';
import nft from './parts/nft.js';
import stock from './parts/stock.js';

const command: Command = buildCommandGroup({
  name: 'crypto',
  description: 'Crypto prices, NFT collections and stock quotes',
  category: 'utility',
  children: [
    { command: crypto, as: 'price' },
    nft,
    stock,
  ],
});

export default command;
