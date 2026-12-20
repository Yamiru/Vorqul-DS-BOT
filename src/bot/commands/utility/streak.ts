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
import { ActivityStreak } from '../../../utils/models.js';
import { progressBar } from '../../../utils/helpers.js';
import { STREAK_REWARDS } from '../../modules/activity.js';
import config from '../../../config/config.json' with { type: 'json' };
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('streak')
    .setDescription('View your activity streak')
    .addUserOption(opt =>
      opt.setName('user').setDescription('User to check').setRequired(false)
    ),

  category: 'utility',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const targetUser = interaction.options.getUser('user') || interaction.user;

    let streak = await ActivityStreak.findOne({ odId: targetUser.id, guildId });

    streak = streak || { currentStreak: 0, longestStreak: 0, totalActiveDays: 0 };

    const milestones = [7, 14, 30, 60, 90, 180, 365];
    const nextMilestone = milestones.find(m => m > streak.currentStreak) || streak.currentStreak + 30;
    const progress = Math.min((streak.currentStreak / nextMilestone) * 100, 100);

    let rankEmoji = '🌱';
    if (streak.currentStreak >= 365) rankEmoji = '👑';
    else if (streak.currentStreak >= 180) rankEmoji = '💎';
    else if (streak.currentStreak >= 90) rankEmoji = '🔥';
    else if (streak.currentStreak >= 30) rankEmoji = '⭐';
    else if (streak.currentStreak >= 14) rankEmoji = '✨';
    else if (streak.currentStreak >= 7) rankEmoji = '🌟';

    const embed = new EmbedBuilder()
      .setTitle(`${rankEmoji} ${targetUser.username}'s Activity Streak`)
      .setThumbnail(targetUser.displayAvatarURL())
      .setColor(config.bot.embedColor as `#${string}`)
      .addFields(
        { name: '🔥 Current Streak', value: `${streak.currentStreak} days`, inline: true },
        { name: '🏆 Longest Streak', value: `${streak.longestStreak} days`, inline: true },
        { name: '📅 Total Active Days', value: `${streak.totalActiveDays}`, inline: true },
        {
          name: `📊 Progress to ${nextMilestone} days`,
          value: `${progressBar(streak.currentStreak, nextMilestone, 15)} ${Math.round(progress)}%`,
          inline: false
        }
      )
      .setTimestamp();

    const upcomingRewards = STREAK_REWARDS
      .filter(r => r.days > streak.currentStreak)
      .slice(0, 3)
      .map(r => `**${r.days} days:** ${r.coins} coins + ${r.xp} XP`)
      .join('\n');

    if (upcomingRewards) {
      embed.addFields({
        name: '🎁 Upcoming Rewards',
        value: upcomingRewards,
        inline: false
      });
    }

    await interaction.reply({ embeds: [embed] });
  }
};

export default command;
