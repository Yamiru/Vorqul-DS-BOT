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

import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits, EmbedBuilder, MessageFlags } from 'discord.js';
import { getDatabase } from '../../../utils/database.js';
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('modstats')
    .setDescription('View moderator activity, actions taken, and ticket response metrics')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((opt) =>
      opt.setName('moderator').setDescription('Specific moderator to inspect').setRequired(false)
    )
    .addIntegerOption((opt) =>
      opt
        .setName('days')
        .setDescription('Lookback period in days (default 30)')
        .addChoices({ name: '7 days', value: 7 }, { name: '30 days', value: 30 }, { name: '90 days', value: 90 })
        .setRequired(false)
    ),

  category: 'moderation',
  guildOnly: true,
  permissions: [PermissionFlagsBits.ModerateMembers],

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const targetMod = interaction.options.getUser('moderator');
    const days = interaction.options.getInteger('days') ?? 30;
    const cutoff = Date.now() - days * 86_400_000;
    const db = getDatabase();

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const [logs, tickets] = await Promise.all([
      db.find<any>('mod_logs', { guild_id: guildId }),
      db.find<any>('tickets', { guild_id: guildId }),
    ]);

    const recentLogs = logs.filter((l) => {
      const ts = l.created_at ? Date.parse(l.created_at) : 0;
      return !ts || ts >= cutoff;
    });

    const recentTickets = tickets.filter((t) => {
      const ts = t.created_at ? Date.parse(t.created_at) : 0;
      return (!ts || ts >= cutoff) && t.first_responder;
    });

    if (targetMod) {
      const myLogs = recentLogs.filter((l) => l.moderator_id === targetMod.id);
      const byAction = new Map<string, number>();
      for (const l of myLogs) {
        const act = String(l.action || 'other').toLowerCase();
        byAction.set(act, (byAction.get(act) || 0) + 1);
      }
      const myTickets = recentTickets.filter((t) => t.first_responder === targetMod.id);
      const breakdown = [...byAction.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `• **${k}**: ${v}`)
        .join('\n') || 'No moderation actions recorded.';

      await interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x5865f2)
            .setTitle(`🛡️ Mod Stats — ${targetMod.username} (${days}d)`)
            .setThumbnail(targetMod.displayAvatarURL())
            .addFields(
              { name: 'Total Actions', value: String(myLogs.length), inline: true },
              { name: 'Tickets Claimed/First Response', value: String(myTickets.length), inline: true },
              { name: 'Action Breakdown', value: breakdown.slice(0, 1024), inline: false }
            ),
        ],
      });
      return;
    }

    const counts = new Map<string, { actions: number; tickets: number }>();
    for (const l of recentLogs) {
      const id = String(l.moderator_id || '');
      if (!id) continue;
      const entry = counts.get(id) || { actions: 0, tickets: 0 };
      entry.actions++;
      counts.set(id, entry);
    }
    for (const t of recentTickets) {
      const id = String(t.first_responder || '');
      if (!id) continue;
      const entry = counts.get(id) || { actions: 0, tickets: 0 };
      entry.tickets++;
      counts.set(id, entry);
    }

    const ranked = [...counts.entries()]
      .sort((a, b) => (b[1].actions + b[1].tickets) - (a[1].actions + a[1].tickets))
      .slice(0, 10);

    const lines = ranked.length
      ? ranked.map(([id, s], i) => `**${i + 1}.** <@${id}> — **${s.actions}** actions · **${s.tickets}** tickets`)
      : ['No moderator activity recorded in this period.'];

    await interaction.editReply({
      embeds: [
        new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle(`🛡️ Staff Activity Leaderboard (${days}d)`)
          .setDescription(lines.join('\n'))
          .setFooter({ text: `Total mod actions: ${recentLogs.length} · Ticket responses: ${recentTickets.length}` }),
      ],
    });
  },
};

export default command;
