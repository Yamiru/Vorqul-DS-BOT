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

import { Client, Events, Interaction, MessageFlags } from 'discord.js';
import { getDatabase } from '../../utils/database.js';
import { i18n } from '../../utils/i18n.js';
import { logger } from '../../utils/logger.js';
import { withLock } from '../../utils/moderation.js';
import { eventButtons, eventEmbed } from '../modules/serverEvents.js';

const REPLIES = { going: 'events.rsvp.going', maybe: 'events.rsvp.maybe', no: 'events.rsvp.notGoing' } as const;

const event = {
  name: Events.InteractionCreate,
  execute: async (_client: Client, interaction: Interaction) => {
    if (!interaction.isButton() || !interaction.customId.startsWith('event_rsvp_')) return;

    const answer = interaction.customId.slice('event_rsvp_'.length) as keyof typeof REPLIES;
    if (!REPLIES[answer]) return;
    const guildId = interaction.guildId!;

    try {
      const row = await withLock(`event:${interaction.message.id}`, async () => {
        const db = getDatabase();
        const found: any = await db.findOne('server_events', { message_id: interaction.message.id });
        if (!found || new Date(found.starts_at).getTime() <= Date.now()) return null;

        found.rsvps = { ...(found.rsvps || {}), [interaction.user.id]: answer };
        await db.update('server_events', { rsvps: found.rsvps }, { id: found.id });
        return found;
      });

      if (!row) {
        await interaction.reply({ content: i18n.t('events.closed', guildId), flags: MessageFlags.Ephemeral });
        return;
      }

      await interaction.update({ embeds: [eventEmbed(row, guildId)], components: [eventButtons(guildId)] });
      await interaction.followUp({ content: i18n.t(REPLIES[answer], guildId, { event: row.name }), flags: MessageFlags.Ephemeral });
    } catch (error) {
      logger.error('Event RSVP failed:', error as Error);
    }
  }
};

export default event;
