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

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from 'discord.js';
import type { Command } from '../../types.js';

function shipScore(id1: string, id2: string): number {
  const pair = [id1, id2].sort().join(':');
  let hash = 2166136261;
  for (let i = 0; i < pair.length; i++) {
    hash ^= pair.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % 101;
}

function verdict(score: number): string {
  if (score >= 90) return '💖 Soulmates! Meant to be together.';
  if (score >= 70) return '💕 Great match! Strong chemistry.';
  if (score >= 50) return '💛 Not bad — worth a shot!';
  if (score >= 25) return '😅 Better as friends.';
  return '💔 Ice cold... maybe stay apart.';
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('ship')
    .setDescription('Check compatibility between two members')
    .addUserOption((opt) => opt.setName('user1').setDescription('First member').setRequired(true))
    .addUserOption((opt) => opt.setName('user2').setDescription('Second member (defaults to you)').setRequired(false)),

  category: 'fun',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const u1 = interaction.options.getUser('user1', true);
    const u2 = interaction.options.getUser('user2') || interaction.user;

    const score = shipScore(u1.id, u2.id);
    const filled = Math.round(score / 10);
    const bar = '💗'.repeat(filled) + '🖤'.repeat(10 - filled);

    const embed = new EmbedBuilder()
      .setColor(score >= 50 ? 0xf472b6 : 0x64748b)
      .setTitle('💘 Love Meter')
      .setDescription(`<@${u1.id}> × <@${u2.id}>\n\n**${score}%** ${bar}\n\n${verdict(score)}`);

    await interaction.reply({ embeds: [embed] });
  },
};

export default command;
