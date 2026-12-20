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

import { ChatInputCommandInteraction, MessageFlags, PermissionFlagsBits, SlashCommandBuilder, TextChannel } from 'discord.js';
import { getDatabase } from '../../../utils/database.js';
import { i18n } from '../../../utils/i18n.js';
import { suppress } from '../../../utils/suppress.js';
import { eventButtons, eventEmbed, parseStart, usersWith } from '../../modules/serverEvents.js';
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('event')
    .setDescription('Plan server events with sign-ups and reminders')
    .addSubcommand(sub => sub.setName('create').setDescription('Create an event')
      .addStringOption(o => o.setName('name').setDescription('Event name').setMaxLength(100).setRequired(true))
      .addStringOption(o => o.setName('starts').setDescription('90m, 3h, 2d or 2026-12-24 18:00 (UTC)').setRequired(true))
      .addStringOption(o => o.setName('description').setDescription('What is it about').setMaxLength(1000)))
    .addSubcommand(sub => sub.setName('list').setDescription('Show upcoming events'))
    .addSubcommand(sub => sub.setName('cancel').setDescription('Cancel an event')
      .addIntegerOption(o => o.setName('id').setDescription('Event number from /event list').setRequired(true))),

  category: 'utility',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const sub = interaction.options.getSubcommand();
    const db = getDatabase();
    const canManage = interaction.memberPermissions?.has(PermissionFlagsBits.ManageEvents) ?? false;
    const say = (key: string, vars?: Record<string, string>) =>
      interaction.reply({ content: i18n.t(key, guildId, vars), flags: MessageFlags.Ephemeral });

    if (sub === 'list') {
      const rows: any[] = await db.find('server_events', { guild_id: guildId });
      const upcoming = rows
        .filter(row => new Date(row.starts_at).getTime() > Date.now())
        .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())
        .slice(0, 15);

      if (upcoming.length === 0) return void await say('events.none');

      const lines = upcoming.map(row =>
        `**#${row.id}** ${row.name} - <t:${Math.floor(new Date(row.starts_at).getTime() / 1000)}:R> (${usersWith(row, 'going').length} ✅)`);
      return void await interaction.reply({ content: lines.join('\n'), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
    }

    if (sub === 'cancel') {
      const id = interaction.options.getInteger('id', true);
      const row: any = await db.findOne('server_events', { id, guild_id: guildId });
      if (!row) return void await say('events.notFound');
      if (!canManage && row.author_id !== interaction.user.id) return void await say('common.noPermission');

      await db.delete('server_events', { id, guild_id: guildId });
      const channel = await interaction.guild!.channels.fetch(row.channel_id).catch(() => null) as TextChannel | null;
      await channel?.messages.delete(row.message_id).catch(suppress('event'));
      return void await say('events.cancelled', { event: row.name });
    }

    if (!canManage) return void await say('common.noPermission');

    const startsAt = parseStart(interaction.options.getString('starts', true));
    if (!startsAt) return void await say('events.badTime');

    const row = {
      guild_id: guildId,
      channel_id: interaction.channelId,
      author_id: interaction.user.id,
      name: interaction.options.getString('name', true),
      description: interaction.options.getString('description'),
      starts_at: startsAt.toISOString(),
      rsvps: {},
      reminded: 0
    };

    await interaction.reply({ embeds: [eventEmbed(row, guildId)], components: [eventButtons(guildId)], allowedMentions: { parse: [] } });
    const message = await interaction.fetchReply();
    await db.insert('server_events', { ...row, message_id: message.id });
  }
};

export default command;
