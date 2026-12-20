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

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, VoiceChannel, MessageFlags, ChannelType } from 'discord.js';
import { getDatabase } from '../../../utils/database.js';
import { GuildSettings } from '../../../utils/models.js';
import { resolveTempChannels } from '../../../shared/featureConfig.js';
import {
  doLock, doUnlock, doSetPassword, doRemovePassword, doJoin, MIN_PASSWORD, MAX_PASSWORD
} from '../../modules/tempChannelControl.js';

export default {
  data: new SlashCommandBuilder()
    .setName('tempchannel')
    .setDescription('Manage your temporary voice channel')
    .addSubcommand(sub =>
      sub.setName('name')
        .setDescription('Rename the channel')
        .addStringOption(opt =>
          opt.setName('name')
            .setDescription('New name')
            .setRequired(true)
            .setMaxLength(100)
        )
    )
    .addSubcommand(sub =>
      sub.setName('limit')
        .setDescription('Set the user limit')
        .addIntegerOption(opt =>
          opt.setName('count')
            .setDescription('Maximum count (0 = unlimited)')
            .setRequired(true)
            .setMinValue(0)
            .setMaxValue(99)
        )
    )
    .addSubcommand(sub =>
      sub.setName('lock')
        .setDescription('Lock your channel so nobody new can join')
    )
    .addSubcommand(sub =>
      sub.setName('unlock')
        .setDescription('Unlock your channel (also removes the password)')
    )
    .addSubcommand(sub =>
      sub.setName('password')
        .setDescription('Lock your channel and set a password')
        .addStringOption(opt =>
          opt.setName('password')
            .setDescription(`${MIN_PASSWORD}-${MAX_PASSWORD} characters`)
            .setRequired(true)
            .setMinLength(MIN_PASSWORD)
            .setMaxLength(MAX_PASSWORD)
        )
    )
    .addSubcommand(sub =>
      sub.setName('removepassword')
        .setDescription('Remove the password (the channel stays locked)')
    )
    .addSubcommand(sub =>
      sub.setName('join')
        .setDescription('Get into a locked channel with its password')
        .addChannelOption(opt =>
          opt.setName('channel')
            .setDescription('The locked voice channel')
            .addChannelTypes(ChannelType.GuildVoice)
            .setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('password')
            .setDescription('Its password')
            .setRequired(true)
            .setMaxLength(MAX_PASSWORD)
        )
    )
    .addSubcommand(sub =>
      sub.setName('allow')
        .setDescription('Allow a user to join')
        .addUserOption(opt =>
          opt.setName('user')
            .setDescription('User')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('deny')
        .setDescription('Deny a user access')
        .addUserOption(opt =>
          opt.setName('user')
            .setDescription('User')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('transfer')
        .setDescription('Transfer channel ownership')
        .addUserOption(opt =>
          opt.setName('user')
            .setDescription('New owner')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('kick')
        .setDescription('Remove a user from the channel')
        .addUserOption(opt =>
          opt.setName('user')
            .setDescription('User')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('info')
        .setDescription('Information about your temp channel')
    ),

  category: 'voice',
  guildOnly: true,

  async execute(interaction: ChatInputCommandInteraction) {
    const subcommand = interaction.options.getSubcommand();
    const db = getDatabase();

    const cfg = resolveTempChannels(await GuildSettings.findOne({ guildId: interaction.guildId! }));
    if (cfg.controlChannel && interaction.channelId !== cfg.controlChannel) {
      return interaction.reply({
        content: `❌ Manage your voice channel in <#${cfg.controlChannel}>.`,
        flags: MessageFlags.Ephemeral
      });
    }

    const reply = (r: { ok: boolean; message: string }) =>
      interaction.reply({ content: r.message, flags: MessageFlags.Ephemeral });

    if (subcommand === 'password' || subcommand === 'join') {
      if ((interaction as any).isPrefixProxy) {
        // A prefix message is public, so a password typed there would be readable by everyone.
        return reply({ ok: false, message: '❌ Use the slash command or the panel button for passwords. A text message would show it to everyone.' });
      }
      if (subcommand === 'password') {
        return reply(await doSetPassword(interaction.guild!, interaction.user.id, interaction.options.getString('password', true)));
      }
      const target = interaction.options.getChannel('channel', true);
      return reply(await doJoin(interaction.guild!, interaction.user.id, target.id, interaction.options.getString('password', true)));
    }
    if (subcommand === 'removepassword') return reply(await doRemovePassword(interaction.guild!, interaction.user.id));
    if (subcommand === 'lock') return reply(await doLock(interaction.guild!, interaction.user.id));
    if (subcommand === 'unlock') return reply(await doUnlock(interaction.guild!, interaction.user.id));

    const tempChannel = await db.findOne('temp_channels', {
      guild_id: interaction.guildId,
      owner_id: interaction.user.id
    });

    if (!tempChannel && subcommand !== 'info') {
      return interaction.reply({
        content: '❌ You do not have any temporary channel. Join the trigger channel to create one.',
        flags: MessageFlags.Ephemeral
      });
    }

    const channel = interaction.guild?.channels.cache.get(tempChannel?.channel_id) as VoiceChannel | undefined;

    if (!channel && subcommand !== 'info') {
      await db.delete('temp_channels', { id: tempChannel.id });
      return interaction.reply({
        content: '❌ Your temporary channel no longer exists.',
        flags: MessageFlags.Ephemeral
      });
    }

    if (subcommand === 'name') {
      const name = interaction.options.getString('name', true);
      await channel!.setName(name);

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle('✅ Name changed')
            .setDescription(`New name: **${name}**`)
            .setColor(0x00FF00)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'limit') {
      const limit = interaction.options.getInteger('count', true);
      await channel!.setUserLimit(limit);

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle('✅ Limit set')
            .setDescription(limit === 0 ? 'Bez limitu' : `Max. ${limit} users`)
            .setColor(0x00FF00)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'allow') {
      const user = interaction.options.getUser('user', true);
      await channel!.permissionOverwrites.edit(user.id, {
        Connect: true,
        ViewChannel: true
      });

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle('✅ User added')
            .setDescription(`${user} can now enter the channel.`)
            .setColor(0x00FF00)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'deny') {
      const user = interaction.options.getUser('user', true);

      if (user.id === interaction.user.id) {
        return interaction.reply({
          content: '❌ You cannot ban yourself.',
          flags: MessageFlags.Ephemeral
        });
      }

      await channel!.permissionOverwrites.edit(user.id, {
        Connect: false
      });

      const member = interaction.guild?.members.cache.get(user.id);
      if (member?.voice.channelId === channel!.id) {
        await member.voice.disconnect('Kicked from the temp channel');
      }

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle('🚫 User blocked')
            .setDescription(`${user} can no longer enter the channel.`)
            .setColor(0xFF6B6B)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'transfer') {
      const user = interaction.options.getUser('user', true);

      if (user.bot) {
        return interaction.reply({
          content: '❌ You cannot transfer ownership to a bot.',
          flags: MessageFlags.Ephemeral
        });
      }

      await db.update('temp_channels', { owner_id: user.id }, { id: tempChannel.id });

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle('✅ Ownership transferred')
            .setDescription(`${user} is now the owner of the channel.`)
            .setColor(0x00FF00)
        ]
      });
    }

    else if (subcommand === 'kick') {
      const user = interaction.options.getUser('user', true);

      if (user.id === interaction.user.id) {
        return interaction.reply({
          content: '❌ You cannot kick yourself.',
          flags: MessageFlags.Ephemeral
        });
      }

      const member = interaction.guild?.members.cache.get(user.id);
      if (member?.voice.channelId !== channel!.id) {
        return interaction.reply({
          content: '❌ User is not in your channel.',
          flags: MessageFlags.Ephemeral
        });
      }

      await member.voice.disconnect('Kicked by the temp channel owner');

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle('👢 User kicked')
            .setDescription(`${user} was kicked from the channel.`)
            .setColor(0xFF6B6B)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'info') {
      if (!tempChannel) {
        return interaction.reply({
          content: '📭 You do not have any temporary channel.',
          flags: MessageFlags.Ephemeral
        });
      }

      const embed = new EmbedBuilder()
        .setTitle('🔊 Your Temp Channel')
        .addFields(
          { name: 'Channel', value: channel ? `<#${channel.id}>` : 'Does not exist', inline: true },
          { name: 'Status', value: tempChannel.password_hash ? '🔑 Password' : tempChannel.is_private ? '🔒 Locked' : '🔓 Open', inline: true },
          { name: 'Limit', value: channel?.userLimit ? `${channel.userLimit}` : 'Bez limitu', inline: true }
        )
        .setColor(0x3498DB);

      if (channel) {
        embed.addFields({
          name: 'Currently in channel',
          value: channel.members.size > 0
            ? channel.members.map(m => `<@${m.id}>`).join(', ')
            : 'Nobody'
        });
      }

      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
  }
};
