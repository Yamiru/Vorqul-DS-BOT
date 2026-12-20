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
  TextChannel,
  ChannelType,
  EmbedBuilder,
  ColorResolvable,
  Role,
  MessageFlags
} from 'discord.js';
import { EmbedHelper } from '../../../../utils/embedHelper.js';
import config from '../../../../config/config.json' with { type: 'json' };
import type { Command } from '../../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('announce')
    .setDescription('Send an announcement (embed) to a channel')
    .addStringOption(option =>
      option
        .setName('message')
        .setDescription('Announcement text')
        .setMaxLength(4000)
        .setRequired(true)
    )
    .addChannelOption(option =>
      option
        .setName('channel')
        .setDescription('Target channel')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('title')
        .setDescription('Announcement title')
        .setMaxLength(256)
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('color')
        .setDescription('Embed color (hex, e.g. #5865F2)')
        .setRequired(false)
    )
    .addRoleOption(option =>
      option
        .setName('ping')
        .setDescription('Role to ping above the announcement')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  category: 'utility',
  guildOnly: true,
  permissions: [PermissionFlagsBits.ManageGuild],

  execute: async (interaction: ChatInputCommandInteraction) => {
    const message = interaction.options.getString('message', true);
    const channel = (interaction.options.getChannel('channel') || interaction.channel) as TextChannel;
    const title = interaction.options.getString('title');
    const color = interaction.options.getString('color') || config.bot.embedColor;
    if (!/^#?[0-9a-f]{6}$/i.test(color)) {
      await interaction.reply({ content: 'Color must be a hex value, e.g. #5865F2.', flags: MessageFlags.Ephemeral });
      return;
    }
    const ping = interaction.options.getRole('ping') as Role | null;

    if (!channel || !channel.isTextBased()) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'An announcement cannot be sent to this channel.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    // The bot posts with its own rights, so the caller must be allowed to write there themselves (as in /say).
    const theirs = interaction.member ? channel.permissionsFor(interaction.member as any) : null;
    if (!theirs?.has(PermissionFlagsBits.SendMessages)) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'You cannot send messages in that channel.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const embed = new EmbedBuilder()
      .setDescription(message)
      .setColor(`#${color.replace('#', '')}` as ColorResolvable)
      .setFooter({ text: `Announcement by ${interaction.user.tag}` })
      .setTimestamp();
    if (title) embed.setTitle(title);

    await channel.send({
      content: ping ? `${ping}` : undefined,
      embeds: [embed],
      allowedMentions: ping ? { roles: [ping.id] } : { parse: [] }
    });

    await interaction.reply({
      embeds: [EmbedHelper.success('Announcement sent', `Announcement sent to ${channel}.`)],
      flags: MessageFlags.Ephemeral
    });
  }
};

export default command;
