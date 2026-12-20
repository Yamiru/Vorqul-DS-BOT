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
import { scheduleTempAction, cancelTempAction } from '../../modules/tempActionScheduler.js';
import type { GuildMember } from 'discord.js';
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('voicemute')
    .setDescription('Mute and deafen in voice channels')
    .addSubcommand(sub =>
      sub.setName('mute').setDescription('Mute a member in voice')
        .addUserOption(opt => opt.setName('user').setDescription('Who to mute').setRequired(true))
        .addStringOption(opt => opt.setName('duration').setDescription('For example 15m or 1h, leave empty for no end'))
        .addStringOption(opt => opt.setName('reason').setDescription('Reason')))
    .addSubcommand(sub =>
      sub.setName('unmute').setDescription('Remove the mute')
        .addUserOption(opt => opt.setName('user').setDescription('Whose to remove').setRequired(true)))
    .addSubcommand(sub =>
      sub.setName('deafen').setDescription('Deafen a member')
        .addUserOption(opt => opt.setName('user').setDescription('Who to deafen').setRequired(true))
        .addStringOption(opt => opt.setName('reason').setDescription('Reason')))
    .addSubcommand(sub =>
      sub.setName('undeafen').setDescription('Remove the deafen')
        .addUserOption(opt => opt.setName('user').setDescription('Whose to remove').setRequired(true)))
    .setDefaultMemberPermissions(PermissionFlagsBits.MuteMembers),

  category: 'voice',
  guildOnly: true,
  permissions: [PermissionFlagsBits.MuteMembers],
  botPermissions: [PermissionFlagsBits.MuteMembers, PermissionFlagsBits.DeafenMembers],

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const sub = interaction.options.getSubcommand();
    const target = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason') || 'No reason given';

    const member = await interaction.guild!.members.fetch(target.id).catch(() => null);
    if (!member) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Not found', 'This user is not on the server.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const moderator = interaction.member as GuildMember;
    if (
      interaction.guild!.ownerId !== moderator.id &&
      member.roles.highest.position >= moderator.roles.highest.position
    ) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'You cannot act on a member with an equal or higher role.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (!member.voice.channel && (sub === 'mute' || sub === 'deafen')) {
      await interaction.reply({
        embeds: [EmbedHelper.warning('Not in a voice channel',
          'The mute applies once they join a voice channel. Discord does not allow it sooner.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    try {
      if (sub === 'unmute') {
        await member.voice.setMute(false, `Removed by ${interaction.user.tag}`);
        await cancelTempAction(guildId, target.id, 'voicemute');
        await interaction.reply({
          embeds: [EmbedHelper.success('Removed', `**${target.tag}** is no longer muted.`)]
        });
        return;
      }

      if (sub === 'undeafen') {
        await member.voice.setDeaf(false, `Removed by ${interaction.user.tag}`);
        await interaction.reply({
          embeds: [EmbedHelper.success('Removed', `**${target.tag}** is no longer deafened.`)]
        });
        return;
      }

      if (sub === 'deafen') {
        await member.voice.setDeaf(true, `${reason} - ${interaction.user.tag}`);
        await interaction.reply({
          embeds: [EmbedHelper.success('Deafened', `**${target.tag}** is deafened.\n**Reason:** ${reason}`)]
        });
        return;
      }

      const durationRaw = interaction.options.getString('duration');
      // Validate before muting: a typo must not leave an unlimited mute behind.
      const parsedMs = durationRaw ? parseTime(durationRaw) : null;
      if (durationRaw && (!parsedMs || parsedMs < 60_000)) {
        await interaction.reply({
          embeds: [EmbedHelper.error('Invalid duration', 'Use a duration like `15m` or `1h` (at least 1 minute). Nobody was muted.')],
          flags: MessageFlags.Ephemeral
        });
        return;
      }
      await member.voice.setMute(true, `${reason} - ${interaction.user.tag}`);

      if (!durationRaw) {
        await cancelTempAction(guildId, target.id, 'voicemute');
        await interaction.reply({
          embeds: [EmbedHelper.success('Muted',
            `**${target.tag}** is muted with no end.\n**Reason:** ${reason}`)]
        });
        return;
      }

      const durationMs = parsedMs!;

      const expiresAt = Date.now() + durationMs;
      await scheduleTempAction({
        type: 'voicemute',
        guildId,
        userId: target.id,
        expiresAt,
        reason,
        moderatorId: interaction.user.id
      });

      await interaction.reply({
        embeds: [EmbedHelper.success('Muted',
          `**${target.tag}** is muted for **${formatDuration(durationMs)}**.\n` +
          `**Reason:** ${reason}\nIt ends <t:${Math.floor(expiresAt / 1000)}:R>.`)]
      });
    } catch {
      await interaction.reply({
        embeds: [EmbedHelper.error('Failed', 'That did not work. Check my permissions.')],
        flags: MessageFlags.Ephemeral
      });
    }
  }
};

export default command;
