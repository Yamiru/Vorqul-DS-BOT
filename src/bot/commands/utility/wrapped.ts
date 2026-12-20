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

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import { getDatabase } from '../../../utils/database.js';
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('wrapped')
    .setDescription('View your server\'s recent activity summary (Server Wrapped)')
    .addIntegerOption((opt) =>
      opt
        .setName('days')
        .setDescription('Number of days to summarize (7 or 30, default 7)')
        .addChoices({ name: 'Last 7 days', value: 7 }, { name: 'Last 30 days', value: 30 })
        .setRequired(false)
    ),

  category: 'utility',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const days = interaction.options.getInteger('days') ?? 7;
    const db = getDatabase();

    await interaction.deferReply();

    const cutoff = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
    const [dailyRows, userRows, channelRows, cmdRows] = await Promise.all([
      db.find<any>('analytics_daily', { guild_id: guildId }),
      db.find<any>('analytics_users', { guild_id: guildId }),
      db.find<any>('analytics_channels', { guild_id: guildId }),
      db.find<any>('analytics_commands', { guild_id: guildId }),
    ]);

    const recent = dailyRows.filter((r) => String(r.date || '') >= cutoff);
    const sum = (k: string) => recent.reduce((acc, r) => acc + (Number(r[k]) || 0), 0);

    const topUsers = [...userRows]
      .sort((a, b) => (Number(b.messages) || 0) - (Number(a.messages) || 0))
      .slice(0, 3);
    const topChannels = [...channelRows]
      .sort((a, b) => (Number(b.messages) || 0) - (Number(a.messages) || 0))
      .slice(0, 3);
    const topCmd = [...cmdRows].sort((a, b) => (Number(b.count) || 0) - (Number(a.count) || 0))[0];

    const medals = ['🥇', '🥈', '🥉'];
    const userText = topUsers.length
      ? topUsers.map((u, i) => `${medals[i]} <@${u.user_id}> — **${u.messages}** msgs`).join('\n')
      : 'No data yet';
    const chanText = topChannels.length
      ? topChannels.map((c, i) => `${medals[i]} <#${c.channel_id}> — **${c.messages}** msgs`).join('\n')
      : 'No data yet';

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(`📊 ${interaction.guild?.name || 'Server'} Wrapped (${days}d)`)
      .addFields(
        { name: '💬 Messages', value: String(sum('messages')), inline: true },
        { name: '👋 New Members', value: String(sum('joins')), inline: true },
        { name: '🎙️ Voice Minutes', value: String(sum('voice_minutes')), inline: true },
        { name: '🏆 Top Members (All-Time)', value: userText, inline: false },
        { name: '🔥 Top Channels (All-Time)', value: chanText, inline: false },
        {
          name: '⚡ Most Used Command',
          value: topCmd ? `\`/${topCmd.name}\` (${topCmd.count}×)` : 'No data yet',
          inline: false,
        }
      )
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};

export default command;
