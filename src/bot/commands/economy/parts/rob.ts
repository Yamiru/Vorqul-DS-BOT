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
import { UserData, GuildSettings } from '../../../../utils/models.js';
import { resolveEconomy } from '../../../../shared/featureConfig.js';
import { formatNumber, randomInt } from '../../../../utils/helpers.js';
import { getDatabase } from '../../../../utils/database.js';
import type { Command } from '../../../types.js';

const MIN_TARGET_CASH = 100;
const MIN_OWN_CASH = 50;

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('rob')
    .setDescription('Try to steal cash from another player')
    .addUserOption(opt => opt.setName('user')
      .setDescription('Who to rob').setRequired(true)),

  category: 'economy',
  guildOnly: true,
  cooldown: 600,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const robber = interaction.user;
    const target = interaction.options.getUser('user', true);

    const settings = await GuildSettings.findOne({ guildId });
    const emoji = resolveEconomy(settings).currencyEmoji;

    if (!resolveEconomy(settings).robEnabled) {
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xed4245)
          .setDescription('Robbing is turned off on this server.')]
      });
      return;
    }

    if (target.id === robber.id) {
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xed4245)
          .setDescription('You cannot rob yourself.')]
      });
      return;
    }

    if (target.bot) {
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xed4245)
          .setDescription('Bots do not carry money.')]
      });
      return;
    }

    const robberData = await UserData.findOne({ odId: robber.id, guildId });
    const targetData = await UserData.findOne({ odId: target.id, guildId });

    const robberCash = robberData?.balance || 0;
    const targetCash = targetData?.balance || 0;

    if (robberCash < MIN_OWN_CASH) {
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xed4245)
          .setDescription(`You need at least ${emoji} **${MIN_OWN_CASH}** to pay the fine if you get caught.`)]
      });
      return;
    }

    if (targetCash < MIN_TARGET_CASH) {
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xed4245)
          .setDescription(`${target.username} carries too little. Try someone richer.`)]
      });
      return;
    }

    const successChance = Math.min(0.6, 0.25 + targetCash / 20000);
    const success = Math.random() < successChance;

    if (success) {
      const stolen = randomInt(Math.floor(targetCash * 0.1), Math.floor(targetCash * 0.35));

      const taken = await getDatabase().decrementIfAtLeast('user_data', 'balance', stolen, {
        user_id: target.id,
        guild_id: guildId
      });
      if (!taken) {
        await interaction.reply({
          embeds: [new EmbedBuilder().setColor(0xed4245)
            .setDescription(`${target.username} spent their cash before you got to it.`)]
        });
        return;
      }
      try {
        await UserData.findOneAndUpdate({ odId: robber.id, guildId }, { $inc: { balance: stolen } }, { upsert: true });
      } catch (error) {
        // Crediting failed after the victim was debited: give the coins back instead of destroying them.
        await UserData.findOneAndUpdate({ odId: target.id, guildId }, { $inc: { balance: stolen } }, { upsert: true });
        throw error;
      }

      await interaction.reply({
        embeds: [new EmbedBuilder()
          .setColor(0x57f287)
          .setTitle('🕵️ Robbery worked')
          .setDescription(`You took ${emoji} **${formatNumber(stolen)}** from ${target}. They will find out at the checkout.`)
          .setFooter({ text: `The chance of success was ${Math.round(successChance * 100)}%` })]
      });
      return;
    }

    const wantedFine = Math.min(robberCash, randomInt(Math.floor(robberCash * 0.1), Math.floor(robberCash * 0.3)));
    // Atomic debit: a concurrent spend can no longer push the balance below zero.
    const paid = await getDatabase().decrementIfAtLeast('user_data', 'balance', wantedFine, {
      user_id: robber.id,
      guild_id: guildId
    });
    const fine = paid ? wantedFine : 0;

    await interaction.reply({
      embeds: [new EmbedBuilder()
        .setColor(0xed4245)
        .setTitle('🚔 You got caught')
        .setDescription(`${target} saw you coming. Fine: ${emoji} **${formatNumber(fine)}**.`)
        .setFooter({ text: `The chance of success was ${Math.round(successChance * 100)}%` })]
    });
  }
};

export default command;
