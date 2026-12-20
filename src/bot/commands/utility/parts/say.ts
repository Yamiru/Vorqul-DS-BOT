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
  GuildMember,
  MessageFlags
} from 'discord.js';
import { EmbedHelper } from '../../../../utils/embedHelper.js';
import type { Command } from '../../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('say')
    .setDescription('Make the bot send a message to a channel')
    .addStringOption(option =>
      option
        .setName('message')
        .setDescription('Message text')
        .setMaxLength(2000)
        .setRequired(true)
    )
    .addChannelOption(option =>
      option
        .setName('channel')
        .setDescription('Channel (defaults to current)')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  category: 'utility',
  guildOnly: true,
  permissions: [PermissionFlagsBits.ManageMessages],

  execute: async (interaction: ChatInputCommandInteraction) => {
    const message = interaction.options.getString('message', true);
    const channel = (interaction.options.getChannel('channel') || interaction.channel) as TextChannel;

    if (!channel || !channel.isTextBased()) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'A message cannot be sent to this channel.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const member = interaction.member as GuildMember;
    const theirs = channel.permissionsFor(member);
    if (!theirs?.has(PermissionFlagsBits.SendMessages)) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'You cannot send messages in that channel.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }
    const canPingAll = theirs.has(PermissionFlagsBits.MentionEveryone);

    await channel.send({
      content: message,
      allowedMentions: canPingAll ? { parse: ['everyone', 'roles', 'users'] } : { parse: ['users'] }
    });
    await interaction.reply({
      embeds: [EmbedHelper.success('Sent', `Message sent to ${channel}.`)],
      flags: MessageFlags.Ephemeral
    });
  }
};

export default command;
