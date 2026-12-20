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
  MessageFlags
} from 'discord.js';
import { EmbedHelper } from '../../../utils/embedHelper.js';
import { parseTime, formatDuration } from '../../../utils/helpers.js';
import {
  scheduleTempAction,
  cancelTempAction,
  listTempActions
} from '../../modules/tempActionScheduler.js';
import type { GuildMember } from 'discord.js';
import type { Command } from '../../types.js';
import { suppress } from '../../../utils/suppress.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('timedrole')
    .setDescription('A role that removes itself after a while')
    .addSubcommand(sub =>
      sub.setName('add').setDescription('Give a role for a set time')
        .addUserOption(opt => opt.setName('user').setDescription('Komu').setRequired(true))
        .addRoleOption(opt => opt.setName('role').setDescription('Which role').setRequired(true))
        .addStringOption(opt => opt.setName('duration')
          .setDescription('For example 1h, 3d or 2w').setRequired(true))
        .addStringOption(opt => opt.setName('reason').setDescription('Reason').setMaxLength(300)))
    .addSubcommand(sub =>
      sub.setName('remove').setDescription('Remove the role and cancel its expiry')
        .addUserOption(opt => opt.setName('user').setDescription('Komu').setRequired(true))
        .addRoleOption(opt => opt.setName('role').setDescription('Which role').setRequired(true)))
    .addSubcommand(sub =>
      sub.setName('list').setDescription('List the running timed actions'))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  category: 'moderation',
  guildOnly: true,
  permissions: [PermissionFlagsBits.ManageRoles],
  botPermissions: [PermissionFlagsBits.ManageRoles],

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const sub = interaction.options.getSubcommand();

    if (sub === 'list') {
      const actions = await listTempActions(guildId);

      if (actions.length === 0) {
        await interaction.reply({
          embeds: [EmbedHelper.info('Timed actions', 'Nothing is running right now.')],
          flags: MessageFlags.Ephemeral
        });
        return;
      }

      const labels: Record<string, string> = {
        ban: '🔨 Ban',
        role: '🎭 Role',
        voicemute: '🔇 Voice mute'
      };

      const lines = actions
        .sort((a, b) => a.expiresAt - b.expiresAt)
        .slice(0, 20)
        .map(a => {
          const what = a.type === 'role' && a.roleId ? `${labels.role} <@&${a.roleId}>` : labels[a.type] || a.type;
          return `${what} - <@${a.userId}> · ends <t:${Math.floor(a.expiresAt / 1000)}:R>`;
        });

      await interaction.reply({
        embeds: [EmbedHelper.info('Timed actions',
          lines.join('\n') + (actions.length > 20 ? `\n\n… and ${actions.length - 20} more` : ''))],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const target = interaction.options.getUser('user', true);
    const role = interaction.options.getRole('role', true);

    const member = await interaction.guild!.members.fetch(target.id).catch(() => null);
    if (!member) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Not found', 'This user is not on the server.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (role.id === guildId || (role as any).managed) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Not possible', 'This role is managed by Discord or an integration and cannot be assigned manually.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const me = interaction.guild!.members.me;
    if (me && role.position >= me.roles.highest.position) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Not possible',
          `The role <@&${role.id}> is above my highest role, so I cannot manage it.`)],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const moderator = interaction.member as GuildMember;
    if (interaction.guild!.ownerId !== moderator.id && role.position >= moderator.roles.highest.position) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Not possible',
          `The role <@&${role.id}> is equal to or above your highest role, so you cannot manage it.`)],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (sub === 'remove') {
      await member.roles.remove(role.id, `Removed by ${interaction.user.tag}`).catch(suppress('timedrole'));
      const had = await cancelTempAction(guildId, target.id, 'role', role.id);

      await interaction.reply({
        embeds: [EmbedHelper.success('Removed',
          `<@&${role.id}> removed from **${target.tag}**.` +
          (had ? '\nThe planned expiry was cancelled.' : ''))]
      });
      return;
    }

    const durationRaw = interaction.options.getString('duration', true);
    const reason = interaction.options.getString('reason') || 'No reason given';
    const durationMs = parseTime(durationRaw);

    if (!durationMs || durationMs < 60_000 || durationMs > 365 * 86_400_000) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Invalid duration',
          'Use a duration like `1h`, `3d` or `2w`. The minimum is 1 minute, the maximum 365 days.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    try {
      await member.roles.add(role.id, `[Timed role ${formatDuration(durationMs)}] ${reason} - ${interaction.user.tag}`);
    } catch {
      await interaction.reply({
        embeds: [EmbedHelper.error('Failed', 'The role could not be given.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const expiresAt = Date.now() + durationMs;
    await scheduleTempAction({
      type: 'role',
      guildId,
      userId: target.id,
      roleId: role.id,
      expiresAt,
      reason,
      moderatorId: interaction.user.id
    });

    await interaction.reply({
      embeds: [EmbedHelper.success('Timed role',
        `**${target.tag}** got <@&${role.id}> for **${formatDuration(durationMs)}**.\n` +
        `**Reason:** ${reason}\nIt is removed <t:${Math.floor(expiresAt / 1000)}:R>.`)]
    });
  }
};

export default command;
