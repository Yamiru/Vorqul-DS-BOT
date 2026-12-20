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

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, MessageFlags } from 'discord.js';
import { getSnipedMessage } from '../../modules/snipeCache.js';
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('snipe')
    .setDescription('Show the most recently deleted message in this channel'),

  category: 'utility',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const snipe = getSnipedMessage(interaction.channelId);
    if (!snipe) {
      await interaction.reply({
        content: '🔍 Nothing recently deleted in this channel.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(0x64748b)
      .setAuthor({ name: snipe.authorTag, iconURL: snipe.authorAvatar || undefined })
      .setDescription(snipe.content || '*[attachment only]*')
      .setTimestamp(snipe.deletedAt);

    if (snipe.attachmentUrl) {
      embed.setImage(snipe.attachmentUrl);
    }

    await interaction.reply({ embeds: [embed] });
  },
};

export default command;
