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
  EmbedBuilder
} from 'discord.js';
import config from '../../../config/config.json' with { type: 'json' };
import type { Command } from '../../types.js';

const responses = [
  { text: 'Yes. Do it before you start thinking again.', type: 'positive' },
  { text: 'Yes, and nobody will bring it up later.', type: 'positive' },
  { text: 'Fine. Yes.', type: 'positive' },
  { text: 'Go. Everyone else already left.', type: 'positive' },
  { text: 'Yes, and it costs less than you fear.', type: 'positive' },
  { text: 'Probably yes. Do not bet the rent on it.', type: 'positive' },
  { text: 'It looks fine from where I sit.', type: 'positive' },
  { text: 'Yes. Whoever told you otherwise had not read it.', type: 'positive' },
  { text: 'Sure. Take a jacket.', type: 'positive' },
  { text: 'Yes. That is the easy part.', type: 'positive' },

  { text: 'Ask me after you have slept.', type: 'neutral' },
  { text: 'Half yes, half no. The half that counts is unclear.', type: 'neutral' },
  { text: 'Not decided yet. Check back after lunch.', type: 'neutral' },
  { text: 'Somebody else in this chat knows. Ask them.', type: 'neutral' },
  { text: 'I know, but not right now.', type: 'neutral' },

  { text: 'No. You already knew.', type: 'negative' },
  { text: 'No, and asking again will not help.', type: 'negative' },
  { text: 'I would not.', type: 'negative' },
  { text: 'No. The group chat agrees with me.', type: 'negative' },
  { text: 'Unlikely. Do not turn it into a plan.', type: 'negative' }
];

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('8ball')
    .setDescription('Ask the magic 8-ball a question')
    .addStringOption(option =>
      option
        .setName('question')
        .setDescription('Your question').setMaxLength(250)
        .setRequired(true)
    ),

  category: 'fun',

  execute: async (interaction: ChatInputCommandInteraction) => {
    const question = interaction.options.getString('question', true);
    const response = responses[Math.floor(Math.random() * responses.length)];

    let color: string;
    switch (response.type) {
      case 'positive':
        color = config.bot.successColor;
        break;
      case 'negative':
        color = config.bot.errorColor;
        break;
      default:
        color = config.bot.warningColor;
    }

    const embed = new EmbedBuilder()
      .setTitle('🎱 Magic 8-Ball')
      .setColor(color as `#${string}`)
      .addFields(
        { name: '❓ Question', value: question },
        { name: '🔮 Answer', value: response.text }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
};

export default command;
