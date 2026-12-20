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
  ButtonInteraction,
  PermissionFlagsBits,
  TextChannel,
  GuildMember,
  MessageFlags,
} from 'discord.js';
import { GuildSettings } from '../../../utils/models.js';
import { canActOn } from '../../../utils/moderation.js';
import { resolveLogging } from '../../../shared/featureConfig.js';
import type { Command } from '../../types.js';

export async function handleReportButton(interaction: ButtonInteraction): Promise<void> {
  if (!interaction.guild) return;

  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)) {
    await interaction.reply({ content: '❌ Only moderators can handle reports.', flags: MessageFlags.Ephemeral });
    return;
  }

  if (interaction.customId === 'report_dismiss') {
    const base = interaction.message.embeds[0];
    await interaction.update({
      embeds: [
        EmbedBuilder.from(base)
          .setColor(0x64748b)
          .setFooter({ text: `Dismissed by ${interaction.user.username}` }),
      ],
      components: [],
    });
    return;
  }

  if (interaction.customId.startsWith('report_claim_')) {
    const base = interaction.message.embeds[0];
    const targetId = interaction.customId.slice('report_claim_'.length);
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`report_timeout_${targetId}`)
        .setLabel('Timeout 10m')
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId('report_dismiss')
        .setLabel('Resolve / Dismiss')
        .setStyle(ButtonStyle.Secondary)
    );
    await interaction.update({
      embeds: [
        EmbedBuilder.from(base)
          .setColor(0x3b82f6)
          .setFooter({ text: `Claimed by ${interaction.user.username}` }),
      ],
      components: [row],
    });
    return;
  }

  if (interaction.customId.startsWith('report_timeout_')) {
    const targetId = interaction.customId.slice('report_timeout_'.length);
    const target = await interaction.guild.members.fetch(targetId).catch(() => null);
    if (!target || !target.moderatable || !canActOn(interaction.member as GuildMember, target, interaction.guild.ownerId)) {
      await interaction.reply({ content: '❌ Cannot timeout this member.', flags: MessageFlags.Ephemeral });
      return;
    }
    await target.timeout(10 * 60_000, `Report handled by ${interaction.user.username}`);
    const base = interaction.message.embeds[0];
    await interaction.update({
      embeds: [
        EmbedBuilder.from(base)
          .setColor(0xef4444)
          .setFooter({ text: `Timed out 10m by ${interaction.user.username}` }),
      ],
      components: [],
    });
  }
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('report')
    .setDescription('Report a member to the moderation team')
    .addUserOption((opt) => opt.setName('user').setDescription('Member to report').setRequired(true))
    .addStringOption((opt) => opt.setName('reason').setDescription('What happened?').setMaxLength(500).setRequired(true)),

  category: 'utility',
  cooldown: 30, // anyone can run it: keep the moderator channel from being flooded
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const target = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason', true).trim();

    if (target.id === interaction.user.id) {
      await interaction.reply({ content: '❌ You cannot report yourself.', flags: MessageFlags.Ephemeral });
      return;
    }

    const settings = await GuildSettings.findOne({ guildId });
    const logs = resolveLogging(settings);
    const channelId = logs.channels.moderation || logs.channels.messages || settings?.logChannels?.moderation;
    const modChannel = channelId ? (interaction.guild?.channels.cache.get(channelId) as TextChannel | undefined) : undefined;

    if (!modChannel || !('send' in modChannel)) {
      await interaction.reply({
        content: '❌ No moderation log channel is configured on this server yet.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId(`report_claim_${target.id}`).setLabel('Claim').setEmoji('✋').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`report_timeout_${target.id}`).setLabel('Timeout 10m').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('report_dismiss').setLabel('Dismiss').setStyle(ButtonStyle.Secondary)
    );

    await modChannel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(0xf59e0b)
          .setTitle('🚨 Member Report')
          .addFields(
            { name: 'Reported User', value: `<@${target.id}> (\`${target.username}\`)`, inline: true },
            { name: 'Reported By', value: `<@${interaction.user.id}>`, inline: true },
            { name: 'Channel', value: `<#${interaction.channelId}>`, inline: true },
            { name: 'Reason', value: reason }
          )
          .setTimestamp(),
      ],
      components: [row],
    });

    await interaction.reply({
      content: '✅ Your report has been sent to the moderation team.',
      flags: MessageFlags.Ephemeral,
    });
  },
};

export default command;
