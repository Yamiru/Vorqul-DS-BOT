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

import type { Client } from 'discord.js';
import { getDatabase } from '../../utils/database.js';
import { MarketListing, UserData } from '../../utils/models.js';
import { logger } from '../../utils/logger.js';

export const ESCROW_DAYS = 3;

/** Gives the buyer's coins back for escrows nobody confirmed within ESCROW_DAYS. */
export async function releaseExpiredEscrows(client: Client): Promise<void> {
  const rows: any[] = await getDatabase().find('market_items', { sold: 2 });
  const cutoff = Date.now() - ESCROW_DAYS * 24 * 60 * 60 * 1000;

  for (const row of rows) {
    const soldAt = new Date(row.sold_at).getTime();
    if (Number.isNaN(soldAt) || soldAt > cutoff) continue;

    try {
      if (!(await MarketListing.settleEscrow(row.id, 3))) continue;
      try {
        await UserData.findOneAndUpdate({ odId: row.buyer_id, guildId: row.guild_id }, { $inc: { balance: row.price } }, { upsert: true });
      } catch (error) {
        await MarketListing.reopenEscrow(row.id, 3);
        throw error;
      }
      const note = `The marketplace order for **${row.item_name}** was not confirmed within ${ESCROW_DAYS} days. ${row.price} coins were returned to the buyer.`;
      for (const userId of [row.buyer_id, row.seller_id]) {
        const user = await client.users.fetch(userId).catch(() => null);
        await user?.send(note).catch(() => {});
      }
    } catch (error) {
      logger.error(`Market escrow refund failed for listing ${row.id}:`, error as Error);
    }
  }
}
