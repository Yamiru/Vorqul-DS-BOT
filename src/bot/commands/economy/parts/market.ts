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

import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  MessageFlags
} from 'discord.js';
import { EmbedHelper } from '../../../../utils/embedHelper.js';
import { MarketListing, UserData } from '../../../../utils/models.js';
import { formatNumber } from '../../../../utils/helpers.js';
import { getDatabase } from '../../../../utils/database.js';
import config from '../../../../config/config.json' with { type: 'json' };
import type { Command } from '../../../types.js';
import { logger } from '../../../../utils/logger.js';
import { ESCROW_DAYS } from '../../../modules/marketEscrow.js';

// Listings older than this are hidden and cannot be bought; the seller's own list is cleaned when they sell again.
const LISTING_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const isExpired = (l: any): boolean =>
  Date.now() - new Date(l.createdAt || l.created_at || Date.now()).getTime() > LISTING_TTL_MS;

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('market')
    .setDescription('Server marketplace for trading')
    .addSubcommand(sub =>
      sub.setName('browse').setDescription('Browse marketplace listings')
    )
    .addSubcommand(sub =>
      sub
        .setName('sell')
        .setDescription('Create a listing')
        .addStringOption(opt =>
          opt.setName('item').setDescription('Item name').setMaxLength(100).setRequired(true)
        )
        .addIntegerOption(opt =>
          opt.setName('price').setDescription('Price in coins').setMinValue(1).setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('description').setDescription('Item description').setMaxLength(300).setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('buy')
        .setDescription('Buy a listing')
        .addStringOption(opt =>
          opt.setName('id').setDescription('Listing ID').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('mylistings').setDescription('View your listings')
    )
    .addSubcommand(sub =>
      sub.setName('orders').setDescription('Your purchases and sales that are waiting for delivery')
    )
    .addSubcommand(sub =>
      sub
        .setName('delivered')
        .setDescription('Seller: tell the buyer the item was handed over')
        .addStringOption(opt =>
          opt.setName('id').setDescription('Order ID').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('received')
        .setDescription('Buyer: confirm you got the item and release the coins to the seller')
        .addStringOption(opt =>
          opt.setName('id').setDescription('Order ID').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('cancel')
        .setDescription('Cancel your listing')
        .addStringOption(opt =>
          opt.setName('id').setDescription('Listing ID').setRequired(true)
        )
    ),

  category: 'economy',

  cooldown: 5,
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const subcommand = interaction.options.getSubcommand();
    const guildId = interaction.guildId!;
    const odId = interaction.user.id;

    switch (subcommand) {
      case 'browse': {
        const allListings = await MarketListing.find({
          guildId,
          status: 'active'
        });

        const listings = allListings
          .filter((l: any) => !isExpired(l))
          .sort((a: any, b: any) => new Date(b.createdAt || b.created_at).getTime() - new Date(a.createdAt || a.created_at).getTime())
          .slice(0, 20);

        if (listings.length === 0) {
          await interaction.reply({
            embeds: [EmbedHelper.info('Marketplace', 'No active listings. Be the first to sell something!')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        const embed = new EmbedBuilder()
          .setTitle('🏪 Marketplace')
          .setColor(config.bot.embedColor as `#${string}`)
          .setDescription('Active listings for sale')
          .setTimestamp();

        for (const listing of listings.slice(0, 10)) {
          embed.addFields({
            name: `${listing.itemName || listing.item_name} - 💰 ${formatNumber(listing.price)}`.slice(0, 250),
            value: [
              String(listing.description || 'No description').slice(0, 300),
              `Seller: <@${listing.sellerId || listing.seller_id}>`,
              `ID: \`${listing._id}\``
            ].join('\n'),
            inline: true
          });
        }

        embed.setFooter({ text: `${listings.length} active listings • Use /market buy <id>` });

        await interaction.reply({ embeds: [embed] });
        break;
      }

      case 'sell': {
        const itemName = interaction.options.getString('item', true);
        const price = interaction.options.getInteger('price', true);
        const description = interaction.options.getString('description');

        const mine = await MarketListing.find({ guildId, sellerId: odId, status: 'active' });
        for (const old of mine.filter((l: any) => isExpired(l))) {
          await MarketListing.findOneAndDelete({ _id: old._id, guildId, sellerId: odId, status: 'active' });
        }
        const existingCount = mine.filter((l: any) => !isExpired(l)).length;

        if (existingCount >= 10) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'You can only have 10 active listings at a time.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        const listing = await MarketListing.create({
          guildId,
          sellerId: odId,
          itemName,
          description,
          price,
          status: 'active'
        });

        await interaction.reply({
          embeds: [
            EmbedHelper.success(
              '📝 Listing Created',
              `**Item:** ${itemName}\n` +
              `**Price:** 💰 ${formatNumber(price)} coins\n` +
              `**ID:** \`${listing._id}\`\n\n` +
              `Others can now buy your item. The listing expires after 14 days. On purchase the coins are held until the buyer confirms with \`/market received\` (or returned after ${ESCROW_DAYS} days). You hand over the item yourself.`
            )
          ]
        });
        break;
      }

      case 'buy': {
        const listingId = interaction.options.getString('id', true);

        const listing = await MarketListing.findOne({
          _id: listingId,
          guildId,
          status: 'active'
        });

        if (!listing || isExpired(listing)) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'Listing not found or no longer available.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        if (listing.sellerId === odId) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'You cannot buy your own listing.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        const buyerData = await UserData.findOne({ odId, guildId });
        if (!buyerData || buyerData.balance < listing.price) {
          await interaction.reply({
            embeds: [
              EmbedHelper.error(
                'Insufficient Funds',
                `You need ${formatNumber(listing.price)} coins but only have ${formatNumber(buyerData?.balance || 0)}.`
              )
            ],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId('market_confirm')
            .setLabel(`Buy for ${formatNumber(listing.price)} coins`)
            .setStyle(ButtonStyle.Success),
          new ButtonBuilder()
            .setCustomId('market_cancel')
            .setLabel('Cancel')
            .setStyle(ButtonStyle.Secondary)
        );

        await interaction.reply({
          embeds: [
            EmbedHelper.info(
              'Confirm Purchase',
              `**Item:** ${listing.itemName}\n` +
              `**Price:** 💰 ${formatNumber(listing.price)} coins\n` +
              `**Seller:** <@${listing.sellerId}>\n\n` +
              `Are you sure you want to buy this?`
            )
          ],
          components: [row]
        });

        const response = await interaction.fetchReply();

        let confirmation;
        try {
          confirmation = await response.awaitMessageComponent({
            filter: i => i.user.id === odId,
            time: 30000,
            componentType: ComponentType.Button
          });
        } catch {
          await interaction.editReply({
            embeds: [EmbedHelper.info('Timeout', 'Purchase cancelled due to timeout.')],
            components: []
          }).catch(() => {});
          break;
        }

        {
          if (confirmation.customId === 'market_confirm') {
            const claimed = await MarketListing.claimForPurchase(listing._id, odId, true);
            if (!claimed) {
              await confirmation.update({
                embeds: [EmbedHelper.error('Error', 'This listing was already sold to someone else.')],
                components: []
              });
              return;
            }

            const db = getDatabase();
            const debited = await db.decrementIfAtLeast('user_data', 'balance', listing.price, {
              user_id: odId,
              guild_id: guildId
            });

            if (!debited) {
              await db.update('market_items', { sold: 0, buyer_id: null, sold_at: null }, { id: listing._id });
              await confirmation.update({
                embeds: [EmbedHelper.error('Insufficient Funds', 'Your balance changed and is no longer enough for this purchase.')],
                components: []
              });
              return;
            }

            await confirmation.update({
              embeds: [
                EmbedHelper.success(
                  '✅ Purchase Complete!',
                  `You bought **${listing.itemName || listing.item_name}** for ${formatNumber(listing.price)} coins.\n\n` +
                  `The coins are held until you confirm with \`/market received id:${listing._id}\` after <@${listing.sellerId || listing.seller_id}> hands the item over. ` +
                  `Without confirmation they are returned to you after ${ESCROW_DAYS} days.`
                )
              ],
              components: []
            });

            try {
              const seller = await interaction.client.users.fetch(listing.sellerId || listing.seller_id);
              await seller.send({
                embeds: [
                  EmbedHelper.success(
                    '💰 Item Sold!',
                    `Your **${listing.itemName || listing.item_name}** was bought by <@${odId}> for ${formatNumber(listing.price)} coins!\n\n` +
                    `Hand the item over, then run \`/market delivered id:${listing._id}\`. You are paid when the buyer confirms.\n` +
                    `Server: ${interaction.guild!.name}`
                  )
                ]
              });
            } catch (error) {
                logger.debug('market: suppressed error', error);
              }
          } else {
            await confirmation.update({
              embeds: [EmbedHelper.info('Cancelled', 'Purchase cancelled.')],
              components: []
            });
          }
        }
        break;
      }

      case 'mylistings': {
        const listings = await MarketListing.find({
          guildId,
          sellerId: odId,
          status: 'active'
        });

        if (listings.length === 0) {
          await interaction.reply({
            embeds: [EmbedHelper.info('Your Listings', 'You have no active listings.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        const embed = new EmbedBuilder()
          .setTitle('📦 Your Listings')
          .setColor(config.bot.embedColor as `#${string}`)
          .setDescription(
            listings.map((l: any, i: number) =>
              `**${i + 1}.** ${l.itemName || l.item_name}\n` +
              `   Price: 💰 ${formatNumber(l.price)}\n` +
              `   ID: \`${l._id}\``
            ).join('\n\n')
          )
          .setFooter({ text: `${listings.length}/10 listings • Use /market cancel <id>` })
          .setTimestamp();

        await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        break;
      }

      case 'orders': {
        const bought = await MarketListing.find({ guildId, buyerId: odId, status: 'escrow' });
        const sold = await MarketListing.find({ guildId, sellerId: odId, status: 'escrow' });
        if (bought.length === 0 && sold.length === 0) {
          await interaction.reply({
            embeds: [EmbedHelper.info('Orders', 'You have no orders waiting for delivery.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }
        const line = (l: any) => `\`${l._id}\` ${l.itemName || l.item_name} - 💰 ${formatNumber(l.price)}`;
        await interaction.reply({
          embeds: [
            EmbedHelper.info(
              'Orders',
              `**You bought (confirm with /market received):**\n${bought.map(line).join('\n') || 'None'}\n\n` +
              `**You sold (hand over, then /market delivered):**\n${sold.map(line).join('\n') || 'None'}`
            )
          ],
          flags: MessageFlags.Ephemeral
        });
        break;
      }

      case 'delivered': {
        const orderId = interaction.options.getString('id', true);
        const order = await MarketListing.findOne({ _id: orderId, guildId, status: 'escrow' });
        if (!order || order.sellerId !== odId) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'No waiting order with this ID that you sold.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }
        const buyer = await interaction.client.users.fetch(order.buyerId).catch(() => null);
        await buyer?.send(
          `<@${odId}> says **${order.itemName}** was handed over. If you got it, run \`/market received id:${order._id}\` in **${interaction.guild!.name}** to release the coins.`
        ).catch(() => {});
        await interaction.reply({
          embeds: [EmbedHelper.success('Buyer notified', 'You are paid as soon as the buyer confirms.')],
          flags: MessageFlags.Ephemeral
        });
        break;
      }

      case 'received': {
        const orderId = interaction.options.getString('id', true);
        const order = await MarketListing.findOne({ _id: orderId, guildId, status: 'escrow' });
        if (!order || order.buyerId !== odId) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'No waiting order with this ID that you bought.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }
        // Closing the escrow is atomic, so a double click cannot pay the seller twice.
        if (!(await MarketListing.settleEscrow(order._id, 1))) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'This order was already closed.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }
        try {
          await UserData.findOneAndUpdate({ odId: order.sellerId, guildId }, { $inc: { balance: order.price } }, { upsert: true });
        } catch (error) {
          logger.error(`Market payout to ${order.sellerId} failed:`, error as Error);
          await MarketListing.reopenEscrow(order._id, 1);
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'The payout failed, nothing was changed. Try again.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }
        const seller = await interaction.client.users.fetch(order.sellerId).catch(() => null);
        await seller?.send(`💰 <@${odId}> confirmed **${order.itemName}**. ${formatNumber(order.price)} coins were paid to you in **${interaction.guild!.name}**.`).catch(() => {});
        await interaction.reply({
          embeds: [EmbedHelper.success('Order complete', `${formatNumber(order.price)} coins were released to <@${order.sellerId}>.`)]
        });
        break;
      }

      case 'cancel': {
        const listingId = interaction.options.getString('id', true);

        const listing = await MarketListing.findOneAndDelete({
          _id: listingId,
          guildId,
          sellerId: odId,
          status: 'active'
        });

        if (!listing) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'Listing not found or not yours.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        await interaction.reply({
          embeds: [EmbedHelper.success('Cancelled', `Listing for **${listing.itemName || listing.item_name}** has been removed.`)],
          flags: MessageFlags.Ephemeral
        });
        break;
      }
    }
  }
};

export default command;
