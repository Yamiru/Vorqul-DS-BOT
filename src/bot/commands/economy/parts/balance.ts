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
import { UserData, GuildSettings } from '../../../../utils/models.js';
import { resolveEconomy } from '../../../../shared/featureConfig.js';
import { formatNumber } from '../../../../utils/helpers.js';
import config from '../../../../config/config.json' with { type: 'json' };
import type { Command } from '../../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('balance')
    .setDescription('Check your or another user\'s balance')
    .addUserOption(option =>
      option
        .setName('user')
        .setDescription('User to check balance for')
        .setRequired(false)
    ),

  category: 'economy',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const targetUser = interaction.options.getUser('user') || interaction.user;

    const settings = await GuildSettings.findOne({ guildId });
    const { currencyEmoji: currency, currencyName } = resolveEconomy(settings);

    let userData = await UserData.findOne({ odId: targetUser.id, guildId });

    // Looking someone up must not create rows (DB bloat, duplicate rows on races): only the caller's own row is created.
    if (!userData && targetUser.id === interaction.user.id) {
      userData = await UserData.create({
        odId: targetUser.id,
        guildId,
        bank: 0
      });
    }
    userData = userData || ({ balance: 0, bank: 0 } as any);

    const total = userData.balance + userData.bank;

    const embed = new EmbedBuilder()
      .setTitle(`${currency} ${targetUser.username}'s Balance`)
      .setThumbnail(targetUser.displayAvatarURL({ size: 128 }))
      .setColor(config.bot.embedColor as `#${string}`)
      .addFields(
        { name: '💵 Wallet', value: `${formatNumber(userData.balance)} ${currencyName}`, inline: true },
        { name: '🏦 Bank', value: `${formatNumber(userData.bank)} ${currencyName}`, inline: true },
        { name: '💎 Total', value: `${formatNumber(total)} ${currencyName}`, inline: true }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
};

export default command;
