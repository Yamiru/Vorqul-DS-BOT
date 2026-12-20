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
import { ModLog } from '../../../utils/models.js';
import { scheduleTempAction } from '../../modules/tempActionScheduler.js';
import type { Command } from '../../types.js';
import { suppress } from '../../../utils/suppress.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('tempban')
    .setDescription('Ban a member for a set time, the bot unbans them afterwards')
    .addUserOption(opt => opt.setName('user').setDescription('Who to ban').setRequired(true))
    .addStringOption(opt => opt.setName('duration')
      .setDescription('For example 30m, 2h or 7d').setRequired(true))
    .addStringOption(opt => opt.setName('reason').setDescription('Reason for the ban'))
    .addIntegerOption(opt => opt.setName('delete_messages')
      .setDescription('Delete messages from the last N hours (0-168)').setMinValue(0).setMaxValue(168))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  category: 'moderation',
  guildOnly: true,
  permissions: [PermissionFlagsBits.BanMembers],
  botPermissions: [PermissionFlagsBits.BanMembers],

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const target = interaction.options.getUser('user', true);
    const durationRaw = interaction.options.getString('duration', true);
    const reason = interaction.options.getString('reason') || 'No reason given';
    const deleteHours = interaction.options.getInteger('delete_messages') || 0;

    const durationMs = parseTime(durationRaw);
    if (!durationMs || durationMs < 60_000) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Invalid duration',
          'Use a duration like `30m`, `2h` or `7d`. The shortest ban is 1 minute.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (target.id === interaction.user.id) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'You cannot ban yourself.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const member = await interaction.guild!.members.fetch(target.id).catch(() => null);

    if (member) {
      if (!member.bannable) {
        await interaction.reply({
          embeds: [EmbedHelper.error('Not possible', 'I cannot ban this member, their role is above mine.')],
          flags: MessageFlags.Ephemeral
        });
        return;
      }

      const executor = await interaction.guild!.members.fetch(interaction.user.id).catch(() => null);
      if (executor && member.roles.highest.position >= executor.roles.highest.position
          && interaction.guild!.ownerId !== interaction.user.id) {
        await interaction.reply({
          embeds: [EmbedHelper.error('Not possible', 'You cannot ban someone with an equal or higher role.')],
          flags: MessageFlags.Ephemeral
        });
        return;
      }
    }

    // An existing ban must survive: the scheduled unban would otherwise lift a permanent one.
    if (await interaction.guild!.bans.fetch(target.id).catch(() => null)) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Not possible', 'This user is already banned. Use `/unban` first if you want to replace the ban.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }
    const expiresAt = Date.now() + durationMs;
    const human = formatDuration(durationMs);

    await target.send(
      `You were temporarily banned from **${interaction.guild!.name}**.\n` +
      `**Duration:** ${human}\n**Reason:** ${reason}\n` +
      `The ban ends <t:${Math.floor(expiresAt / 1000)}:R>.`
    ).catch(suppress('tempban'));

    try {
      await interaction.guild!.members.ban(target.id, {
        reason: `[TempBan ${human}] ${reason} - ${interaction.user.tag}`,
        deleteMessageSeconds: deleteHours * 3600
      });
    } catch {
      await interaction.reply({
        embeds: [EmbedHelper.error('Failed', 'The ban did not work.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    await scheduleTempAction({
      type: 'ban',
      guildId,
      userId: target.id,
      expiresAt,
      reason,
      moderatorId: interaction.user.id
    });

    await ModLog.create({
      guildId,
      userId: target.id,
      moderatorId: interaction.user.id,
      action: 'ban',
      reason: `[TempBan ${human}] ${reason}`,
      duration: durationMs
    });

    await interaction.reply({
      embeds: [EmbedHelper.success('Temporary ban',
        `**${target.tag}** is banned for **${human}**.\n` +
        `**Reason:** ${reason}\n` +
        `The ban ends <t:${Math.floor(expiresAt / 1000)}:R>.`)]
    });
  }
};

export default command;
