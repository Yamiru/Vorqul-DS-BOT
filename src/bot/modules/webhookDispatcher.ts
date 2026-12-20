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

import crypto from 'crypto';
import axios from 'axios';
import https from 'https';
import { GuildSettings } from '../../utils/models.js';
import { logger } from '../../utils/logger.js';
import { assertPublicUrl, publicLookup } from '../../shared/safeUrl.js';
import { vorqulHeaders } from '../../shared/vorqul.js';

export type WebhookEvent = 'memberJoin' | 'memberLeave' | 'memberBan' | 'memberUnban' | 'dashboardLog';

export async function dispatchWebhook(guildId: string, event: WebhookEvent, data: Record<string, any>): Promise<void> {
  try {
    const settings: any = await GuildSettings.findOne({ guildId });
    const wh = settings?.webhooks;
    if (!wh?.enabled || !wh.url) return;

    const events = wh.events || {};
    if (events[event] === false) return;

    const bodyObj = { event, guildId, timestamp: new Date().toISOString(), data };
    const raw = JSON.stringify(bodyObj);

    const headers = vorqulHeaders({ 'Content-Type': 'application/json' }, 'webhook');
    if (wh.secret) {
      headers['X-Vorqul-Signature'] = 'sha256=' + crypto.createHmac('sha256', wh.secret).update(raw).digest('hex');
    }

    let target: URL;
    try {
      target = await assertPublicUrl(String(wh.url), { httpsOnly: true });
    } catch (err: any) {
      logger.warn(`Webhook target rejected: ${err?.message || err}`);
      return;
    }

    await axios
      .post(target.toString(), raw, {
        headers,
        timeout: 5000,
        maxRedirects: 0,
        httpsAgent: new https.Agent({ lookup: publicLookup as any }),
        maxContentLength: 1024 * 1024
      })
      .catch((err: any) => {
        logger.warn(`Webhook POST to ${target.host} failed: ${err?.message || err}`);
      });
  } catch (err) {
    logger.error('Webhook dispatch error:', err as Error);
  }
}
