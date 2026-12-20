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
  EmbedBuilder,
  MessageFlags
} from 'discord.js';
import { getDatabase } from '../../../utils/database.js';
import { GuildSettings, UserData } from '../../../utils/models.js';
import { gameAllowed, resolveEconomy } from '../../../shared/featureConfig.js';

export default {
  data: new SlashCommandBuilder()
    .setName('coinflip')
    .setDescription('Flip a coin')
    .addStringOption(opt =>
      opt.setName('choice')
        .setDescription('Your choice')
        .addChoices(
          { name: 'Heads', value: 'heads' },
          { name: 'Tails', value: 'tails' }
        )
    )
    .addIntegerOption(opt =>
      opt.setName('bet')
        .setDescription('Bet (coins)')
        .setMinValue(1)
    ),

  category: 'fun',
  async execute(interaction: ChatInputCommandInteraction) {
    const choice = interaction.options.getString('choice');
    const bet = interaction.options.getInteger('bet');
    const db = getDatabase();

    const settings = await GuildSettings.findOne({ guildId: interaction.guildId });
    const economy = resolveEconomy(settings);
    const currencyEmoji = economy.currencyEmoji;

    const result = Math.random() < 0.5 ? 'heads' : 'tails';
    const resultText = result === 'heads' ? '👑 Heads' : '🦅 Tails';

    if (!bet) {
      const embed = new EmbedBuilder()
        .setTitle('🪙 Coinflip')
        .setDescription(`The coin landed on: **${resultText}**`)
        .setColor(0xFFD700);

      if (choice) {
        const won = choice === result;
        embed.addFields({
          name: won ? '🎉 You won!' : '😢 You lost!',
          value: `Your guess: ${choice === 'heads' ? '👑 Heads' : '🦅 Tails'}`
        });
        embed.setColor(won ? 0x00FF00 : 0xFF0000);
      }

      return interaction.reply({ embeds: [embed] });
    }

    if (!interaction.guildId) {
      return interaction.reply({ content: '❌ Betting works only inside a server.', flags: MessageFlags.Ephemeral });
    }

    if (!gameAllowed(economy, 'coinflip')) {
      return interaction.reply({
        content: '❌ Coinflip betting is disabled on this server.',
        flags: MessageFlags.Ephemeral
      });
    }

    if (bet < economy.minBet || bet > economy.maxBet) {
      return interaction.reply({
        content: `❌ Bet must be between ${economy.minBet} and ${economy.maxBet}.`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (!choice) {
      return interaction.reply({
        content: '❌ You must choose heads or tails for the bet!',
        flags: MessageFlags.Ephemeral
      });
    }

    const guildId = interaction.guildId!;
    const userId = interaction.user.id;

    let userData = await UserData.findOne({ odId: userId, guildId });
    if (!userData) {
      userData = await UserData.create({ odId: userId, guildId });
    }
    const balance = userData.balance || 0;

    if (balance < bet) {
      return interaction.reply({
        content: `❌ You do not have enough coins! You have: ${currencyEmoji} ${balance}`,
        flags: MessageFlags.Ephemeral
      });
    }

    const debited = await db.decrementIfAtLeast('user_data', 'balance', bet, {
      user_id: userId,
      guild_id: guildId
    });

    if (!debited) {
      return interaction.reply({
        content: '❌ Your balance changed and is no longer enough for this bet.',
        flags: MessageFlags.Ephemeral
      });
    }

    const won = choice === result;
    const winnings = won ? bet : -bet;

    if (won) {
      await db.increment('user_data', { balance: bet * 2 }, { user_id: userId, guild_id: guildId });
    }

    const newBalance = balance - bet + (won ? bet * 2 : 0);

    const embed = new EmbedBuilder()
      .setTitle('🪙 Coinflip - Gambling')
      .setDescription(`The coin landed on: **${resultText}**`)
      .addFields(
        { name: 'Your choice', value: choice === 'heads' ? '👑 Heads' : '🦅 Tails', inline: true },
        { name: 'Bet', value: `${currencyEmoji} ${bet}`, inline: true },
        {
          name: won ? '🎉 Win!' : '💸 Loss',
          value: `${won ? '+' : ''}${currencyEmoji} ${winnings}`,
          inline: true
        },
        { name: 'New balance', value: `${currencyEmoji} ${newBalance}` }
      )
      .setColor(won ? 0x00FF00 : 0xFF0000);

    await interaction.reply({ embeds: [embed] });
  }
};
