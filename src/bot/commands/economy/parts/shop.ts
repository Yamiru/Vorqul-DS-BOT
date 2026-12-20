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

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, MessageFlags } from 'discord.js';
import { EmbedHelper } from '../../../../utils/embedHelper.js';
import { UserData, GuildSettings } from '../../../../utils/models.js';
import { addSafeRole, formatNumber } from '../../../../utils/helpers.js';
import config from '../../../../config/config.json' with { type: 'json' };
import { getDatabase } from '../../../../utils/database.js';
import { withLock } from '../../../../utils/moderation.js';
import type { Command } from '../../../types.js';

interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  emoji: string;
  type: 'role' | 'item' | 'boost';
  roleId?: string;
  duration?: number;
}

const DEFAULT_SHOP: ShopItem[] = [
  { id: 'vip_role', name: 'VIP Role', description: 'Get the VIP role for 30 days', price: 5000, emoji: '👑', type: 'role' },
  { id: 'xp_boost', name: '2x XP Boost', description: 'Double XP for 24 hours', price: 2000, emoji: '⚡', type: 'boost', duration: 24 },
  { id: 'custom_color', name: 'Custom Color', description: 'Custom name color', price: 3000, emoji: '🎨', type: 'item' },
  { id: 'nickname', name: 'Nickname Change', description: 'Nickname change', price: 1000, emoji: '📝', type: 'item' }
];

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('shop')
    .setDescription('Server shop')
    .addSubcommand(sub =>
      sub.setName('browse').setDescription('Browse the shop')
    )
    .addSubcommand(sub =>
      sub
        .setName('buy')
        .setDescription('Buy an item')
        .addStringOption(opt =>
          opt
            .setName('item')
            .setDescription('Item to buy')
            .setRequired(true)
            .setAutocomplete(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('inventory').setDescription('View your inventory')
    ),

  category: 'economy',

  cooldown: 5,
  guildOnly: true,

  execute: (interaction: ChatInputCommandInteraction) => withLock(`econ:${interaction.guildId}:${interaction.user.id}`, async () => {
    const subcommand = interaction.options.getSubcommand();
    const guildId = interaction.guildId!;
    const odId = interaction.user.id;

    const settings = await GuildSettings.findOne({ guildId });
    const currencyEmoji = settings?.economy?.currencyEmoji || '💰';
    const currencyName = settings?.economy?.currencyName || 'coins';

    let userData = await UserData.findOne({ odId, guildId });
    if (!userData) {
      userData = await UserData.create({ odId, guildId });
    }

    const shopItems = (settings as any)?.shop?.items || DEFAULT_SHOP;

    switch (subcommand) {
      case 'browse': {
        const embed = new EmbedBuilder()
          .setTitle('🛒 Server Shop')
          .setDescription(`Your balance: ${currencyEmoji} **${formatNumber(userData.balance)}** ${currencyName}`)
          .setColor(config.bot.embedColor as `#${string}`)
          .setTimestamp();

        for (const item of shopItems) {
          const canAfford = userData.balance >= item.price;
          embed.addFields({
            name: `${item.emoji} ${item.name} - ${currencyEmoji} ${formatNumber(item.price)}`,
            value: `${item.description}\n${canAfford ? '✅ Available' : '❌ Not enough money'}`,
            inline: true
          });
        }

        embed.setFooter({ text: 'Use /shop buy <item> to buy' });

        await interaction.reply({ embeds: [embed] });
        break;
      }

      case 'buy': {
        const itemId = interaction.options.getString('item', true);
        const item = shopItems.find((i: ShopItem) => i.id === itemId || i.name.toLowerCase() === itemId.toLowerCase());

        if (!item) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'Item not found.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        if (userData.balance < item.price) {
          await interaction.reply({
            embeds: [
              EmbedHelper.error(
                'Insufficient Funds',
                `You need ${currencyEmoji} ${formatNumber(item.price)} ${currencyName}, but you only have ${currencyEmoji} ${formatNumber(userData.balance)}.`
              )
            ],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        const paid = await getDatabase().decrementIfAtLeast(
          'user_data',
          'balance',
          item.price,
          { user_id: odId, guild_id: guildId }
        );

        if (!paid) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'You no longer have enough coins for this item.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        const balanceAfter = userData.balance - item.price; // not assigned to the doc: save() would write a stale absolute balance

        let successMessage = '';

        // A role item without a role id (the default VIP Role) would charge and hand over nothing, so it is kept as an inventory item.
        const kind = item.type === 'role' && !item.roleId ? 'item' : item.type;
        switch (kind) {
          case 'role':
            try {
              const member = await interaction.guild!.members.fetch(odId);
              await addSafeRole(member, item.roleId);
              successMessage = `You got the role <@&${item.roleId}>.`;
            } catch {
              await getDatabase().increment('user_data', { balance: item.price }, { user_id: odId, guild_id: guildId });
              await interaction.reply({
                embeds: [EmbedHelper.error('Error', 'I could not give you that role, so you were not charged.')],
                flags: MessageFlags.Ephemeral
              });
              return;
            }
            break;

          case 'boost':

            if (!userData.inventory) userData.inventory = [];
            userData.inventory.push({
              itemId: item.id,
              quantity: 1,
              expiresAt: new Date(Date.now() + (item.duration || 24) * 60 * 60 * 1000)
            } as any);
            successMessage = `${item.name} was activated for ${item.duration} hours!`;
            break;

          case 'item': {
            if (!userData.inventory) userData.inventory = [];
            const existingItem = userData.inventory.find((i: any) => i.itemId === item.id);
            if (existingItem) {
              existingItem.quantity++;
            } else {
              userData.inventory.push({ itemId: item.id, quantity: 1 });
            }
            successMessage = `${item.name} was added to your inventory!`;
            break;
          }
        }

        await userData.save();

        await interaction.reply({
          embeds: [
            EmbedHelper.success(
              '🛒 Purchase Complete!',
              `You bought **${item.emoji} ${item.name}**!\n\n${successMessage}\n\n` +
              `**New balance:** ${currencyEmoji} ${formatNumber(balanceAfter)} ${currencyName}`
            )
          ]
        });
        break;
      }

      case 'inventory': {
        const inventory = userData.inventory || [];

        if (inventory.length === 0) {
          await interaction.reply({
            embeds: [EmbedHelper.info('Inventory', 'Your inventory is empty.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        const embed = new EmbedBuilder()
          .setTitle(`🎒 ${interaction.user.username}'s Inventory`)
          .setColor(config.bot.embedColor as `#${string}`)
          .setTimestamp();

        const itemGroups = new Map<string, number>();
        for (const inv of inventory) {
          const item = shopItems.find((i: ShopItem) => i.id === inv.itemId);
          if (item) {
            const current = itemGroups.get(item.id) || 0;
            itemGroups.set(item.id, current + inv.quantity);
          }
        }

        const itemList = Array.from(itemGroups.entries()).map(([itemId, qty]) => {
          const item = shopItems.find((i: ShopItem) => i.id === itemId);
          return item ? `${item.emoji} **${item.name}** x${qty}` : null;
        }).filter(Boolean).join('\n');

        embed.setDescription(itemList || 'Empty');

        await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        break;
      }
    }
  })
};

export default command;
