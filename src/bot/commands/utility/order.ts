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
  ChannelType,
  ChatInputCommandInteraction,
  EmbedBuilder,
  MessageFlags,
  SlashCommandBuilder,
  TextChannel,
} from 'discord.js';
import config from '../../../config/config.json' with { type: 'json' };
import { GuildSettings, Order } from '../../../utils/models.js';
import { ORDER_STATUSES, SETTABLE_STATUSES, staffStats, stars } from '../../../shared/orders.js';
import {
  notReady, askClose, changeStatus, findByChannel, isManager, isReady, isStaff, loadOrderConfig,
  orderEmbed, orderPanel, reviewOrder, say,
} from '../../modules/orders.js';
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('order')
    .setDescription('Commissions and store orders')
    .addSubcommand(sub => sub
      .setName('setup')
      .setDescription('Configure orders (Manage Server)')
      .addRoleOption(o => o.setName('staff_role').setDescription('Role that manages orders (add more in the dashboard)').setRequired(true))
      .addChannelOption(o => o.setName('logs_channel').setDescription('Order logs and transcripts').addChannelTypes(ChannelType.GuildText).setRequired(true))
      .addChannelOption(o => o.setName('category').setDescription('Category for order channels').addChannelTypes(ChannelType.GuildCategory))
      .addChannelOption(o => o.setName('reviews_channel').setDescription('Reviews (default: logs channel)').addChannelTypes(ChannelType.GuildText))
      .addIntegerOption(o => o.setName('delete_after').setDescription('Seconds before a closed channel is deleted, 0 keeps it (default 15)').setMinValue(0).setMaxValue(3600))
      .addIntegerOption(o => o.setName('transcript_limit').setDescription('Messages saved in a transcript (default 500)').setMinValue(100).setMaxValue(1000)))
    .addSubcommand(sub => sub
      .setName('panel')
      .setDescription('Post the Create order panel here (Manage Server)')
      .addStringOption(o => o.setName('title').setDescription('Panel title').setMaxLength(80))
      .addStringOption(o => o.setName('description').setDescription('Panel text').setMaxLength(1000)))
    .addSubcommand(sub => sub.setName('info').setDescription('Show the order in this channel'))
    .addSubcommand(sub => sub.setName('close').setDescription('Close the order in this channel'))
    .addSubcommand(sub => sub
      .setName('status')
      .setDescription('Change the status of the order in this channel (staff)')
      .addStringOption(o => o.setName('value').setDescription('New status').setRequired(true)
        .addChoices(...SETTABLE_STATUSES.map(value => ({ name: ORDER_STATUSES[value].label, value })))))
    .addSubcommand(sub => sub
      .setName('review')
      .setDescription('Review one of your closed orders')
      .addIntegerOption(o => o.setName('number').setDescription('Order number').setMinValue(1).setRequired(true))
      .addIntegerOption(o => o.setName('rating').setDescription('1 to 5').setMinValue(1).setMaxValue(5).setRequired(true))
      .addStringOption(o => o.setName('comment').setDescription('Your feedback').setMinLength(3).setMaxLength(1000).setRequired(true)))
    .addSubcommand(sub => sub
      .setName('stats')
      .setDescription('Staff order statistics (staff)')
      .addUserOption(o => o.setName('user').setDescription('Staff member')))
    .addSubcommandGroup(group => group
      .setName('blacklist')
      .setDescription('Users who cannot open orders (Manage Server)')
      .addSubcommand(sub => sub.setName('add').setDescription('Block a user from opening orders')
        .addUserOption(o => o.setName('user').setDescription('User').setRequired(true))
        .addStringOption(o => o.setName('reason').setDescription('Reason').setMaxLength(500)))
      .addSubcommand(sub => sub.setName('remove').setDescription('Unblock a user')
        .addUserOption(o => o.setName('user').setDescription('User').setRequired(true)))
      .addSubcommand(sub => sub.setName('list').setDescription('Show blocked users'))),

  category: 'utility',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const group = interaction.options.getSubcommandGroup(false);
    const sub = interaction.options.getSubcommand();
    const { settings, cfg } = await loadOrderConfig(guildId);

    if ((sub === 'setup' || sub === 'panel' || group === 'blacklist') && !isManager(interaction)) {
      await say(interaction, 'You need the Manage Server permission.');
      return;
    }

    const save = (orders: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
      GuildSettings.findOneAndUpdate(
        { guildId },
        { $set: { orders: { ...(settings as any)?.orders, ...orders }, ...extra } },
        { upsert: true },
      );

    if (group === 'blacklist') {
      if (sub === 'list') {
        const lines = cfg.blacklist.slice(0, 15).map((e, i) => `${i + 1}. <@${e.userId}> - ${e.reason.slice(0, 80)}`);
        if (cfg.blacklist.length > 15) lines.push(`…and ${cfg.blacklist.length - 15} more.`);
        await say(interaction, lines.join('\n') || 'The order blacklist is empty.');
        return;
      }
      const user = interaction.options.getUser('user', true);
      const rest = cfg.blacklist.filter(e => e.userId !== user.id);
      if (sub === 'add') {
        const reason = interaction.options.getString('reason') || 'No reason provided';
        await save({ blacklist: [...rest, { userId: user.id, reason, by: interaction.user.id, at: new Date().toISOString() }] });
        await say(interaction, `🚫 <@${user.id}> can no longer open orders.\nReason: ${reason}`);
      } else if (rest.length === cfg.blacklist.length) {
        await say(interaction, `<@${user.id}> was not blacklisted.`);
      } else {
        await save({ blacklist: rest });
        await say(interaction, `✅ <@${user.id}> was removed from the blacklist.`);
      }
      return;
    }

    switch (sub) {
      case 'setup': {
        const staff = interaction.options.getRole('staff_role', true);
        if (staff.id === guildId) {
          await say(interaction, '@everyone cannot be the staff role: everybody would manage orders.');
          return;
        }
        const logs = interaction.options.getChannel('logs_channel', true);
        await save({
          enabled: true,
          staffRoleIds: [staff.id],
          staffRoleId: '',
          logChannelId: logs.id,
          categoryId: interaction.options.getChannel('category')?.id || '',
          reviewChannelId: interaction.options.getChannel('reviews_channel')?.id || '',
          deleteAfterSeconds: interaction.options.getInteger('delete_after') ?? cfg.deleteAfterSeconds,
          transcriptLimit: interaction.options.getInteger('transcript_limit') ?? cfg.transcriptLimit,
        }, { modules: { ...(settings as any)?.modules, orders: { enabled: true } } });
        await say(interaction, `✅ Orders configured. Staff: <@&${staff.id}>, logs: <#${logs.id}>.\nRun \`/order panel\` in the channel where customers should order.`);
        return;
      }

      case 'panel': {
        if (!isReady(cfg)) { await say(interaction, notReady(interaction.guildId!)); return; }
        await (interaction.channel as TextChannel).send(
          orderPanel(interaction.options.getString('title'), interaction.options.getString('description')),
        );
        await say(interaction, 'Order panel posted.');
        return;
      }

      case 'review':
        await reviewOrder(
          interaction,
          interaction.options.getInteger('number', true),
          interaction.options.getInteger('rating', true),
          interaction.options.getString('comment', true),
        );
        return;

      case 'stats': {
        if (!isStaff(interaction, cfg)) { await say(interaction, 'Only staff can view order statistics.'); return; }
        const user = interaction.options.getUser('user') || interaction.user;
        const stats = staffStats(await Order.find(guildId), user.id);
        await interaction.reply({
          embeds: [new EmbedBuilder()
            .setColor(config.bot.embedColor as `#${string}`)
            .setTitle(`Order stats • ${user.username}`)
            .setThumbnail(user.displayAvatarURL())
            .addFields(
              { name: 'Claimed', value: String(stats.claimed), inline: true },
              { name: 'Completed', value: String(stats.completed), inline: true },
              { name: 'Closed', value: String(stats.closed), inline: true },
              { name: 'Rating', value: stats.reviews ? `${stars(Math.round(stats.rating))} ${stats.rating.toFixed(1)} (${stats.reviews})` : 'No reviews yet' },
            )],
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      default: {
        const order = await findByChannel(guildId, interaction.channelId);
        if (!order) { await say(interaction, 'This channel is not an order channel.'); return; }
        if (sub === 'close') await askClose(interaction, order.number);
        else if (sub === 'status') await changeStatus(interaction, order.number, interaction.options.getString('value', true));
        else if (order.customer_id === interaction.user.id || isStaff(interaction, cfg)) {
          await interaction.reply({ embeds: [orderEmbed(order, interaction.guildId!)], flags: MessageFlags.Ephemeral });
        } else await say(interaction, 'Only the customer or staff can view this order.');
      }
    }
  },
};

export default command;
