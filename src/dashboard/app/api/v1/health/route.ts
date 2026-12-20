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

import { NextResponse } from 'next/server';
import { vorqulUrl, yamiruCredit, yamiruUrl } from '@shared/vorqul';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'vorqul-dashboard',
    credit: yamiruCredit(),
    website: vorqulUrl(),
    author: yamiruUrl(),
    time: new Date().toISOString()
  });
}
