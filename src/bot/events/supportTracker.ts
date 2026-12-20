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

import { Client, Events, Message } from 'discord.js';
import { GuildSettings, Order, Ticket } from '../../utils/models.js';

/** Records when a ticket or order got its first answer from someone other than its author. */
const event = {
  name: Events.MessageCreate,
  execute: async (_client: Client, message: Message) => {
    if (!message.guildId || message.author.bot || message.system) return;
    const name = 'name' in message.channel ? String(message.channel.name) : '';
    const kind = name.startsWith('ticket-') ? 'tickets' : name.startsWith('order-') ? 'orders' : null;
    if (!kind) return;

    const settings: any = await GuildSettings.findOne({ guildId: message.guildId });
    if (settings?.[kind]?.trackStats !== true) return;

    const answered = { first_response_at: new Date().toISOString(), first_responder: message.author.id };
    if (kind === 'orders') {
      const order = await Order.findOne(message.guildId, { channel_id: message.channelId });
      if (order && !order.first_response_at && order.customer_id !== message.author.id) await Order.update(order.id, answered);
      return;
    }
    const ticket = await Ticket.findOne({ guildId: message.guildId, channelId: message.channelId });
    if (ticket && !ticket.firstResponseAt && ticket.odId !== message.author.id) await Ticket.recordResponse(ticket.id, answered);
  },
};

export default event;
