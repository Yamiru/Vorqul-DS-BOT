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

// MySQL 8 and newer log in with caching_sha2_password. Without TLS the driver refuses to fetch the
// server's public key (error PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED), so the bot could not connect at all.
// Both switches are opt-in: TLS is the safe one, the public key is for a database on a private network.
const on = (v: string | undefined) => /^(1|true|yes|on)$/i.test((v || '').trim());

export function mysqlSecurity(env: NodeJS.ProcessEnv = process.env): { ssl?: { rejectUnauthorized: boolean }; allowPublicKeyRetrieval?: boolean } {
  const out: { ssl?: { rejectUnauthorized: boolean }; allowPublicKeyRetrieval?: boolean } = {};
  if (on(env.DB_SSL)) out.ssl = { rejectUnauthorized: true };
  if (on(env.DB_ALLOW_PUBLIC_KEY)) out.allowPublicKeyRetrieval = true;
  return out;
}
