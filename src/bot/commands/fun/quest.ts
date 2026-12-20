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
import { EmbedHelper } from '../../../utils/embedHelper.js';
import { ActivityStreak } from '../../../utils/models.js';
import { formatNumber, progressBar } from '../../../utils/helpers.js';
import { DAILY_QUESTS, WEEKLY_QUESTS, getWeekStart, loadQuests } from '../../modules/activity.js';
import config from '../../../config/config.json' with { type: 'json' };
import { withLock } from '../../../utils/moderation.js';
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('quest')
    .setDescription('Server quests and challenges')
    .addSubcommand(sub =>
      sub.setName('daily').setDescription('View daily quests')
    )
    .addSubcommand(sub =>
      sub.setName('weekly').setDescription('View weekly quests')
    )
    .addSubcommand(sub =>
      sub.setName('claim').setDescription('Claim completed quest rewards')
    )
    .addSubcommand(sub =>
      sub.setName('progress').setDescription('View your quest progress')
    ),

  category: 'fun',
  guildOnly: true,
  cooldown: 3,

  execute: (interaction: ChatInputCommandInteraction) => withLock(`econ:${interaction.guildId}:${interaction.user.id}`, async () => {
    const subcommand = interaction.options.getSubcommand();
    const guildId = interaction.guildId!;
    const odId = interaction.user.id;

    const now = new Date();
    const userQuest = await loadQuests(guildId, odId, now);

    switch (subcommand) {
      case 'daily': {
        const dailyQuests = DAILY_QUESTS;
        const embed = new EmbedBuilder()
          .setTitle('📋 Daily Quests')
          .setColor(config.bot.embedColor as `#${string}`)
          .setDescription('Complete quests to earn rewards!')
          .setFooter({ text: 'Resets daily at midnight (bot server time)' })
          .setTimestamp();

        for (const quest of dailyQuests) {
          const progress = userQuest.dailyProgress[quest.id] || 0;
          const completed = progress >= quest.goal;
          const claimed = userQuest.claimedQuests.includes(`daily_${quest.id}_${now.toDateString()}`);

          embed.addFields({
            name: `${completed ? '✅' : '⬜'} ${quest.name}`,
            value: [
              quest.description,
              `Progress: ${progressBar(progress, quest.goal, 10)} ${progress}/${quest.goal}`,
              `Reward: 💰 ${formatNumber(quest.reward.coins)} coins, ✨ ${formatNumber(quest.reward.xp)} XP`,
              claimed ? '🎁 Claimed!' : (completed ? '🎁 Ready to claim!' : '')
            ].filter(Boolean).join('\n'),
            inline: false
          });
        }

        await interaction.reply({ embeds: [embed] });
        break;
      }

      case 'weekly': {
        const weeklyQuests = WEEKLY_QUESTS;
        const embed = new EmbedBuilder()
          .setTitle('📅 Weekly Quests')
          .setColor('#FFD700')
          .setDescription('Bigger challenges, bigger rewards!')
          .setFooter({ text: 'Resets every Monday at midnight (bot server time)' })
          .setTimestamp();

        for (const quest of weeklyQuests) {
          const progress = userQuest.weeklyProgress[quest.id] || 0;
          const completed = progress >= quest.goal;
          const weekKey = `weekly_${quest.id}_${getWeekStart(now).toDateString()}`;
          const claimed = userQuest.claimedQuests.includes(weekKey);

          embed.addFields({
            name: `${completed ? '✅' : '⬜'} ${quest.name}`,
            value: [
              quest.description,
              `Progress: ${progressBar(progress, quest.goal, 10)} ${progress}/${quest.goal}`,
              `Reward: 💰 ${formatNumber(quest.reward.coins)} coins, ✨ ${formatNumber(quest.reward.xp)} XP`,
              claimed ? '🎁 Claimed!' : (completed ? '🎁 Ready to claim!' : '')
            ].filter(Boolean).join('\n'),
            inline: false
          });
        }

        await interaction.reply({ embeds: [embed] });
        break;
      }

      case 'claim': {
        const dailyQuests = DAILY_QUESTS;
        const weeklyQuests = WEEKLY_QUESTS;
        let totalCoins = 0;
        let totalXp = 0;
        let claimedCount = 0;
        const newKeys: string[] = [];

        for (const quest of dailyQuests) {
          const progress = userQuest.dailyProgress[quest.id] || 0;
          const claimKey = `daily_${quest.id}_${now.toDateString()}`;

          if (progress >= quest.goal && !userQuest.claimedQuests.includes(claimKey)) {
            totalCoins += quest.reward.coins;
            totalXp += quest.reward.xp;
            userQuest.claimedQuests.push(claimKey);
            newKeys.push(claimKey);
            claimedCount++;
          }
        }

        for (const quest of weeklyQuests) {
          const progress = userQuest.weeklyProgress[quest.id] || 0;
          const claimKey = `weekly_${quest.id}_${getWeekStart(now).toDateString()}`;

          if (progress >= quest.goal && !userQuest.claimedQuests.includes(claimKey)) {
            totalCoins += quest.reward.coins;
            totalXp += quest.reward.xp;
            userQuest.claimedQuests.push(claimKey);
            newKeys.push(claimKey);
            claimedCount++;
          }
        }

        if (claimedCount === 0) {
          await interaction.reply({
            embeds: [EmbedHelper.info('No Rewards', 'No completed quests to claim.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        userQuest.totalCoinsEarned += totalCoins;
        userQuest.totalXpEarned += totalXp;
        userQuest.questsCompleted += claimedCount;

        if (userQuest.claimedQuests.length > 100) {
          userQuest.claimedQuests = userQuest.claimedQuests.slice(-100);
        }

        await userQuest.save();

        const { UserData } = await import('../../../utils/models.js');
        // The claim is stored first so a failure can never pay twice; if the payout fails the claim is undone.
        try {
          await UserData.findOneAndUpdate(
            { odId, guildId },
            {
              $inc: {
                balance: totalCoins,
                totalXp: totalXp,
                xp: totalXp
              }
            },
            { upsert: true }
          );
        } catch (error) {
          userQuest.claimedQuests = userQuest.claimedQuests.filter((k: string) => !newKeys.includes(k));
          userQuest.totalCoinsEarned -= totalCoins;
          userQuest.totalXpEarned -= totalXp;
          userQuest.questsCompleted -= claimedCount;
          await userQuest.save().catch(() => {});
          throw error;
        }

        await interaction.reply({
          embeds: [
            EmbedHelper.success(
              '🎁 Rewards Claimed!',
              `**Quests Completed:** ${claimedCount}\n` +
              `**Coins Earned:** 💰 ${formatNumber(totalCoins)}\n` +
              `**XP Earned:** ✨ ${formatNumber(totalXp)}`
            )
          ]
        });
        break;
      }

      case 'progress': {
        const embed = new EmbedBuilder()
          .setTitle(`📊 ${interaction.user.username}'s Quest Progress`)
          .setColor(config.bot.embedColor as `#${string}`)
          .setThumbnail(interaction.user.displayAvatarURL())
          .addFields(
            { name: '🏆 Quests Completed', value: formatNumber(userQuest.questsCompleted), inline: true },
            { name: '💰 Total Coins Earned', value: formatNumber(userQuest.totalCoinsEarned), inline: true },
            { name: '✨ Total XP Earned', value: formatNumber(userQuest.totalXpEarned), inline: true },
            { name: '🔥 Current Streak', value: `${(await ActivityStreak.findOne({ guildId, odId }))?.currentStreak || 0} days`, inline: true }
          )
          .setTimestamp();

        await interaction.reply({ embeds: [embed] });
        break;
      }
    }
  })
};

export default command;
