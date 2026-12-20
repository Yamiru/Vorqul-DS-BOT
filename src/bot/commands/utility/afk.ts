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
  MessageFlags
} from 'discord.js';
import { EmbedHelper } from '../../../utils/embedHelper.js';
import { AfkStatus } from '../../../utils/models.js';
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('afk')
    .setDescription('Set your AFK status')
    .addStringOption(opt =>
      opt.setName('reason').setDescription('AFK reason').setMaxLength(100).setRequired(false)
    ),

  category: 'utility',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const reason = interaction.options.getString('reason') || 'AFK';
    const odId = interaction.user.id;
    const guildId = interaction.guildId;

    const existing = await AfkStatus.findOne({ odId, guildId });

    if (existing) {
      await AfkStatus.deleteOne({ odId, guildId });

      await interaction.reply({
        embeds: [EmbedHelper.success('Welcome Back!', 'Your AFK status has been removed.')],
        flags: MessageFlags.Ephemeral
      });
    } else {
      await AfkStatus.create({
        odId,
        guildId,
        reason,
        setAt: new Date()
      });

      await interaction.reply({
        embeds: [
          EmbedHelper.info(
            '💤 AFK Set',
            `I'll let others know you're AFK.\n**Reason:** ${reason}`
          )
        ]
      });
    }
  }
};

export default command;
