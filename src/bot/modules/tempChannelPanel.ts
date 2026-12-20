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
  VoiceChannel,
  GuildMember,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ButtonInteraction,
  ModalBuilder,
  ModalSubmitInteraction,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits,
  MessageFlags,
} from 'discord.js';
import { getDatabase } from '../../utils/database.js';
import { logger } from '../../utils/logger.js';
import { doSetPassword, doRemovePassword, MIN_PASSWORD, MAX_PASSWORD } from './tempChannelControl.js';

export async function sendTempChannelPanel(channel: VoiceChannel, owner: GuildMember): Promise<void> {
  try {
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('tc_lock').setLabel('Lock').setEmoji('🔒').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('tc_unlock').setLabel('Unlock').setEmoji('🔓').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('tc_limit').setLabel('Limit').setEmoji('👥').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('tc_rename').setLabel('Rename').setEmoji('✏️').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('tc_claim').setLabel('Claim').setEmoji('👑').setStyle(ButtonStyle.Success)
    );

    const passwordRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('tc_password').setLabel('Set password').setEmoji('🔑').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('tc_nopass').setLabel('Remove password').setEmoji('🗝️').setStyle(ButtonStyle.Secondary)
    );

    await channel.send({
      content: `<@${owner.id}>`,
      embeds: [
        new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle('🎙️ Voice Channel Controls')
          .setDescription('Use the buttons below to manage your temporary voice channel.'),
      ],
      components: [row, passwordRow],
    });
  } catch (error) {
    logger.debug('tempChannelPanel: could not send panel', error);
  }
}

export async function handleTempChannelInteraction(
  interaction: ButtonInteraction | ModalSubmitInteraction
): Promise<void> {
  if (!interaction.guild || !interaction.channelId) return;

  const db = getDatabase();
  const record = await db.findOne('temp_channels', {
    guild_id: interaction.guild.id,
    channel_id: interaction.channelId,
  });

  if (!record) {
    await interaction.reply({
      content: '❌ This is not an active temporary voice channel.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const voiceChannel = interaction.guild.channels.cache.get(interaction.channelId) as VoiceChannel | undefined;
  if (!voiceChannel || !voiceChannel.isVoiceBased()) {
    await interaction.reply({ content: '❌ Voice channel not found.', flags: MessageFlags.Ephemeral });
    return;
  }

  if (interaction.isButton() && interaction.customId === 'tc_claim') {
    const ownerStillHere = voiceChannel.members.has(record.owner_id);
    if (ownerStillHere) {
      await interaction.reply({
        content: `❌ The current owner (<@${record.owner_id}>) is still in the channel.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (!voiceChannel.members.has(interaction.user.id)) {
      await interaction.reply({
        content: '❌ Join the voice channel first to claim it.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await db.update('temp_channels', { owner_id: interaction.user.id }, { channel_id: voiceChannel.id });
    await interaction.reply({
      content: `👑 <@${interaction.user.id}> is now the owner of this voice channel!`,
    });
    return;
  }

  if (record.owner_id !== interaction.user.id) {
    await interaction.reply({
      content: '❌ Only the channel owner can use these controls.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (interaction.isModalSubmit()) {
    if (interaction.customId === 'tc_rename_modal') {
      const name = interaction.fields.getTextInputValue('name').trim().slice(0, 100);
      if (!name) {
        await interaction.reply({ content: '❌ Name cannot be empty.', flags: MessageFlags.Ephemeral });
        return;
      }
      await voiceChannel.setName(name);
      await interaction.reply({ content: `✅ Channel renamed to **${name}**.`, flags: MessageFlags.Ephemeral });
      return;
    }

    if (interaction.customId === 'tc_limit_modal') {
      const count = Number(interaction.fields.getTextInputValue('limit').trim());
      if (!Number.isInteger(count) || count < 0 || count > 99) {
        await interaction.reply({ content: '❌ Enter a whole number between 0 and 99.', flags: MessageFlags.Ephemeral });
        return;
      }
      await voiceChannel.setUserLimit(count);
      await interaction.reply({
        content: count === 0 ? '✅ User limit removed.' : `✅ User limit set to **${count}**.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (interaction.customId === 'tc_password_modal') {
      const result = await doSetPassword(interaction.guild, interaction.user.id, interaction.fields.getTextInputValue('password'));
      await interaction.reply({ content: result.message, flags: MessageFlags.Ephemeral });
      return;
    }
    return;
  }

  // Button actions
  if (interaction.customId === 'tc_lock') {
    await voiceChannel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
      [PermissionFlagsBits.Connect.toString()]: false,
    }).catch(async () => {
      await voiceChannel.permissionOverwrites.edit(interaction.guild!.id, { Connect: false });
    });
    await db.update('temp_channels', { is_private: true }, { channel_id: voiceChannel.id });
    await interaction.reply({ content: '🔒 Channel locked.', flags: MessageFlags.Ephemeral });
    return;
  }

  if (interaction.customId === 'tc_unlock') {
    await voiceChannel.permissionOverwrites.edit(interaction.guild.id, { Connect: null });
    await db.update('temp_channels', { is_private: false }, { channel_id: voiceChannel.id });
    await interaction.reply({ content: '🔓 Channel unlocked.', flags: MessageFlags.Ephemeral });
    return;
  }

  if (interaction.customId === 'tc_nopass') {
    const result = await doRemovePassword(interaction.guild, interaction.user.id);
    await interaction.reply({ content: result.message, flags: MessageFlags.Ephemeral });
    return;
  }

  if (interaction.customId === 'tc_password') {
    await interaction.showModal(
      new ModalBuilder()
        .setCustomId('tc_password_modal')
        .setTitle('Set a password')
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('password')
              .setLabel(`Password (${MIN_PASSWORD}-${MAX_PASSWORD} characters)`)
              .setStyle(TextInputStyle.Short)
              .setMinLength(MIN_PASSWORD)
              .setMaxLength(MAX_PASSWORD)
              .setRequired(true)
          )
        )
    );
    return;
  }

  if (interaction.customId === 'tc_rename') {
    const modal = new ModalBuilder()
      .setCustomId('tc_rename_modal')
      .setTitle('Rename Voice Channel')
      .addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId('name')
            .setLabel('New channel name')
            .setStyle(TextInputStyle.Short)
            .setMaxLength(100)
            .setRequired(true)
        )
      );
    await interaction.showModal(modal);
    return;
  }

  if (interaction.customId === 'tc_limit') {
    const modal = new ModalBuilder()
      .setCustomId('tc_limit_modal')
      .setTitle('Set User Limit')
      .addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId('limit')
            .setLabel('Max users (0 = unlimited, max 99)')
            .setStyle(TextInputStyle.Short)
            .setMaxLength(2)
            .setRequired(true)
        )
      );
    await interaction.showModal(modal);
  }
}
