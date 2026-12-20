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
  MessageFlags
} from 'discord.js';
import { EmbedHelper } from '../../../utils/embedHelper.js';
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('lock')
    .setDescription('Lock a channel (members will not be able to send messages)')
    .addChannelOption(option =>
      option
        .setName('channel')
        .setDescription('Channel (defaults to current)')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('reason')
        .setDescription('Reason for locking')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  category: 'moderation',
  guildOnly: true,
  permissions: [PermissionFlagsBits.ManageChannels],
  botPermissions: [PermissionFlagsBits.ManageRoles],

  execute: async (interaction: ChatInputCommandInteraction) => {
    const channel = (interaction.options.getChannel('channel') || interaction.channel) as TextChannel;
    const reason = interaction.options.getString('reason') || 'No reason provided';
    const everyone = interaction.guild!.roles.everyone;

    if (!channel || !('permissionOverwrites' in channel)) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'This channel cannot be locked.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    // The slash-command permission check covers the channel the command was typed in, not the chosen target channel.
    if (!channel.permissionsFor(interaction.member as any)?.has(PermissionFlagsBits.ManageChannels)) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'You need Manage Channels in that channel.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    await channel.permissionOverwrites.edit(everyone, { SendMessages: false }, { reason });

    await interaction.reply({
      embeds: [EmbedHelper.warning(`🔒 Channel ${channel.name} has been locked`, `**Reason:** ${reason}`)]
    });
  }
};

export default command;
