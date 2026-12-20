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


import NextAuth from 'next-auth';
import { getAuthOptions } from '@/lib/auth';
import { requestIsHttps } from '@/lib/requestProtocol';
import { NextRequest } from 'next/server';

async function handler(req: NextRequest, context: { params: Promise<{ nextauth: string[] }> }) {
  const params = await context.params;
  const https = requestIsHttps(req.headers, req.nextUrl.protocol);
  return NextAuth(req, { params }, getAuthOptions(https));
}

export { handler as GET, handler as POST };
