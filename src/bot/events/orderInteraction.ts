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

import { Client, Events, Interaction } from 'discord.js';
import { logger } from '../../utils/logger.js';
import { suppress } from '../../utils/suppress.js';
import { askClose, changeStatus, claimOrder, closeOrder, createOrder, payOrder, reviewOrder, say, showOrderForm, showPriceModal, showReviewModal } from '../modules/orders.js';

const event = {
  name: Events.InteractionCreate,
  execute: async (client: Client, interaction: Interaction) => {
    if (!interaction.isButton() && !interaction.isStringSelectMenu() && !interaction.isModalSubmit()) return;
    if (!interaction.customId.startsWith('order:')) return;

    const [, action, raw, ratingRaw, guildId] = interaction.customId.split(':');
    const number = Number(raw);
    const isRating = action === 'rate' || action === 'ratemodal';
    if (!interaction.guild && !isRating) return;

    try {
      if (isRating) {
        if (!/^\d{15,25}$/.test(guildId || '')) return;
        const rating = Number(ratingRaw);
        if (interaction.isButton() && action === 'rate') await showReviewModal(interaction, number, rating, guildId);
        else if (interaction.isModalSubmit() && action === 'ratemodal') {
          const guild = await client.guilds.fetch(guildId).catch(() => null);
          if (!guild) return void await say(interaction, 'That server is not available any more.');
          await reviewOrder(interaction, number, rating, interaction.fields.getTextInputValue('comment') || '', guild);
        }
        return;
      }
      if (interaction.isModalSubmit()) {
        if (action === 'form') await createOrder(interaction);
        else if (action === 'pricemodal') await payOrder(interaction, number, 'price', interaction.fields.getTextInputValue('price'));
      } else if (interaction.isStringSelectMenu()) {
        if (action === 'status') await changeStatus(interaction, number, interaction.values[0]);
      } else if (action === 'create') await showOrderForm(interaction);
      else if (action === 'claim') await claimOrder(interaction, number, false);
      else if (action === 'unclaim') await claimOrder(interaction, number, true);
      else if (action === 'price') await showPriceModal(interaction, number);
      else if (action === 'accept') await payOrder(interaction, number, 'accept');
      else if (action === 'paid') await payOrder(interaction, number, 'paid');
      else if (action === 'close') await askClose(interaction, number);
      else if (action === 'closeyes') await closeOrder(interaction, number);
      else if (action === 'closeno') await interaction.update({ content: 'Closing cancelled.', components: [] });
    } catch (error) {
      logger.error('orderInteraction error:', error as Error);
      await say(interaction, 'Something went wrong while processing that order action.')?.catch(suppress('orderInteraction'));
    }
  },
};

export default event;
