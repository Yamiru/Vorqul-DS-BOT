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
  PermissionFlagsBits,
  ChannelType,
  MessageFlags,
} from 'discord.js';
import { getDatabase } from '../../../utils/database.js';
import { GuildSettings } from '../../../utils/models.js';
import { buildTeamLeaderboardEmbed, logTeamChange } from '../../modules/teamReporter.js';
import type { Command } from '../../types.js';

interface TeamRow {
  guild_id: string;
  name: string;
  roles: string[];
  points: number;
}

function normalizeRoles(raw: unknown): string[] {
  if (Array.isArray(raw)) return [...new Set(raw.map(String).filter(Boolean))];
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? [...new Set(parsed.map(String).filter(Boolean))] : [];
    } catch {
      return [];
    }
  }
  return [];
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('team')
    .setDescription('House / Team points system with multi-role support')
    .addSubcommand((sub) =>
      sub.setName('leaderboard').setDescription('View the server team points leaderboard')
    )
    .addSubcommand((sub) =>
      sub
        .setName('create')
        .setDescription('Create a team and assign one or more roles (Admin)')
        .addStringOption((opt) => opt.setName('name').setDescription('Team name').setMaxLength(40).setRequired(true))
        .addRoleOption((opt) => opt.setName('role1').setDescription('First role in this team').setRequired(true))
        .addRoleOption((opt) => opt.setName('role2').setDescription('Second role in this team').setRequired(false))
        .addRoleOption((opt) => opt.setName('role3').setDescription('Third role in this team').setRequired(false))
    )
    .addSubcommand((sub) =>
      sub
        .setName('addrole')
        .setDescription('Add a role to an existing team (Admin)')
        .addStringOption((opt) => opt.setName('name').setDescription('Team name').setRequired(true))
        .addRoleOption((opt) => opt.setName('role').setDescription('Role to add').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('removerole')
        .setDescription('Remove a role from a team (Admin)')
        .addStringOption((opt) => opt.setName('name').setDescription('Team name').setRequired(true))
        .addRoleOption((opt) => opt.setName('role').setDescription('Role to remove').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('points')
        .setDescription('Add or subtract points for a team (Admin)')
        .addStringOption((opt) => opt.setName('name').setDescription('Team name').setRequired(true))
        .addIntegerOption((opt) => opt.setName('amount').setDescription('Points to add (negative to subtract)').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('delete')
        .setDescription('Delete a team (Admin)')
        .addStringOption((opt) => opt.setName('name').setDescription('Team name').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('config')
        .setDescription('Configure team change log channel and automatic periodic stats (Admin)')
        .addChannelOption((opt) =>
          opt
            .setName('log_channel')
            .setDescription('Channel where team changes are logged')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
        .addChannelOption((opt) =>
          opt
            .setName('stats_channel')
            .setDescription('Channel for automatic periodic team stats')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
        .addIntegerOption((opt) =>
          opt
            .setName('interval_minutes')
            .setDescription('Auto-post stats every X minutes (0 = off, e.g. 60 or 1440)')
            .setMinValue(0)
            .setMaxValue(10080)
            .setRequired(false)
        )
    ),

  category: 'fun',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const sub = interaction.options.getSubcommand();
    const db = getDatabase();

    const guildSettings = await GuildSettings.findOne({ guildId }).catch(() => null);
    if (guildSettings?.modules?.teams === false && sub !== 'config') {
      await interaction.reply({
        content: '❌ Teams system is disabled on this server (enable it in Dashboard → Activity & Fun → Teams).',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'leaderboard') {
      const embed = await buildTeamLeaderboardEmbed(guildId);
      if (!embed) {
        await interaction.reply({
          content: '🏆 No teams configured yet. Admins can create one with `/team create` or in the dashboard.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await interaction.reply({ embeds: [embed] });
      return;
    }

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      await interaction.reply({
        content: '❌ You need **Manage Server** permission to manage teams.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'config') {
      const logCh = interaction.options.getChannel('log_channel');
      const statsCh = interaction.options.getChannel('stats_channel');
      const interval = interaction.options.getInteger('interval_minutes');

      const existing = await db.findOne<any>('team_settings', { guild_id: guildId });
      const next = {
        guild_id: guildId,
        log_channel_id: logCh ? logCh.id : (existing?.log_channel_id ?? null),
        stats_channel_id: statsCh ? statsCh.id : (existing?.stats_channel_id ?? null),
        interval_minutes: interval !== null ? interval : (existing?.interval_minutes ?? 0),
      };

      await db.upsert('team_settings', next, ['guild_id']);
      await interaction.reply({
        content:
          `✅ Team settings updated:\n` +
          `• **Log channel:** ${next.log_channel_id ? `<#${next.log_channel_id}>` : 'Not set'}\n` +
          `• **Auto-stats channel:** ${next.stats_channel_id ? `<#${next.stats_channel_id}>` : 'Uses log channel'}\n` +
          `• **Auto-stats interval:** ${next.interval_minutes > 0 ? `Every **${next.interval_minutes}** min` : 'Disabled'}`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const name = interaction.options.getString('name', true).trim();

    if (sub === 'create') {
      const r1 = interaction.options.getRole('role1', true);
      const r2 = interaction.options.getRole('role2');
      const r3 = interaction.options.getRole('role3');
      const roles = [...new Set([r1.id, r2?.id, r3?.id].filter((x): x is string => Boolean(x)))];

      const existing = await db.findOne('teams', { guild_id: guildId, name });
      if (existing) {
        await interaction.reply({ content: `❌ Team **${name}** already exists.`, flags: MessageFlags.Ephemeral });
        return;
      }

      await db.insert('teams', { guild_id: guildId, name, roles, points: 0 });
      await logTeamChange(interaction.client, guildId, `<@${interaction.user.id}> created team **${name}** with roles: ${roles.map((id) => `<@&${id}>`).join(', ')}`);
      await interaction.reply({
        content: `✅ Created team **${name}** with roles: ${roles.map((id) => `<@&${id}>`).join(', ')}`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const team = await db.findOne<TeamRow>('teams', { guild_id: guildId, name });
    if (!team) {
      await interaction.reply({ content: `❌ Team **${name}** not found.`, flags: MessageFlags.Ephemeral });
      return;
    }

    if (sub === 'addrole') {
      const role = interaction.options.getRole('role', true);
      const roles = normalizeRoles(team.roles);
      if (!roles.includes(role.id)) roles.push(role.id);
      await db.update('teams', { roles }, { guild_id: guildId, name });
      await logTeamChange(interaction.client, guildId, `<@${interaction.user.id}> added role <@&${role.id}> to team **${name}**.`);
      await interaction.reply({
        content: `✅ Added <@&${role.id}> to **${name}** (${roles.length} role(s) total).`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'removerole') {
      const role = interaction.options.getRole('role', true);
      const roles = normalizeRoles(team.roles).filter((id) => id !== role.id);
      await db.update('teams', { roles }, { guild_id: guildId, name });
      await logTeamChange(interaction.client, guildId, `<@${interaction.user.id}> removed role <@&${role.id}> from team **${name}**.`);
      await interaction.reply({
        content: `✅ Removed <@&${role.id}> from **${name}**.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'points') {
      const amount = interaction.options.getInteger('amount', true);
      await db.increment('teams', { points: amount }, { guild_id: guildId, name });
      const updated = await db.findOne<TeamRow>('teams', { guild_id: guildId, name });
      await logTeamChange(
        interaction.client,
        guildId,
        `<@${interaction.user.id}> adjusted **${name}** by **${amount >= 0 ? `+${amount}` : amount} pts** (New total: **${updated?.points ?? 0} pts**).`
      );
      await interaction.reply({
        content: `🏆 **${name}** ${amount >= 0 ? `+${amount}` : amount} pts → **${updated?.points ?? 0} pts**`,
      });
      return;
    }

    if (sub === 'delete') {
      await db.delete('teams', { guild_id: guildId, name });
      await logTeamChange(interaction.client, guildId, `<@${interaction.user.id}> deleted team **${name}**.`);
      await interaction.reply({ content: `🗑️ Deleted team **${name}**.`, flags: MessageFlags.Ephemeral });
    }
  },
};

export default command;
