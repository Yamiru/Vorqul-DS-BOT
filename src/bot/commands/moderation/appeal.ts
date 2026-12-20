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
  PermissionFlagsBits
} from 'discord.js';
import { submitAppeal } from '../../modules/appealFlow.js';
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('appeal')
    .setDescription('Submit an appeal for a warning, mute or other moderation action')
    .addStringOption(o => o.setName('reason').setDescription('Explain why the action should be reviewed').setRequired(true).setMaxLength(1000))
    .setDefaultMemberPermissions(PermissionFlagsBits.SendMessages),

  category: 'moderation',
  guildOnly: true,
  cooldown: 60, // anyone can run it and it may open a private channel per call

  execute: async (interaction: ChatInputCommandInteraction) => {
    await submitAppeal(interaction, interaction.options.getString('reason', true));
  }
};

export default command;
