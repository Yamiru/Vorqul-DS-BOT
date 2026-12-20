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

export const SECRET_MASK = '••••••••';

export function maskSettingsSecrets(raw: Record<string, any>): Record<string, any> {
  const out = { ...raw };
  if (out.webhooks && typeof out.webhooks === 'object' && out.webhooks.secret) {
    out.webhooks = { ...out.webhooks, secret: SECRET_MASK };
  }
  if (out.socials?.twitch && typeof out.socials.twitch === 'object' && out.socials.twitch.clientSecret) {
    out.socials = {
      ...out.socials,
      twitch: { ...out.socials.twitch, clientSecret: SECRET_MASK },
    };
  }
  return out;
}

export function restoreMaskedSecrets(before: Record<string, any>, body: Record<string, any>): void {
  if (body.webhooks && typeof body.webhooks === 'object' && body.webhooks.secret === SECRET_MASK) {
    body.webhooks = { ...body.webhooks, secret: before.webhooks?.secret || '' };
  }
  if (body.socials?.twitch && typeof body.socials.twitch === 'object' && body.socials.twitch.clientSecret === SECRET_MASK) {
    body.socials = {
      ...body.socials,
      twitch: { ...body.socials.twitch, clientSecret: before.socials?.twitch?.clientSecret || '' },
    };
  }
}
