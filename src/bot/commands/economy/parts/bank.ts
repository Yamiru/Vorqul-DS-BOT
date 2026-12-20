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
import { UserData, GuildSettings } from '../../../../utils/models.js';
import { resolveEconomy } from '../../../../shared/featureConfig.js';
import { formatNumber } from '../../../../utils/helpers.js';
import { getDatabase } from '../../../../utils/database.js';
import { withLock } from '../../../../utils/moderation.js';
import type { Command } from '../../../types.js';

function parseAmount(input: string, available: number): number | null {
  const value = input.trim().toLowerCase();
  if (['all', 'vsetko', 'všetko', 'max'].includes(value)) return available;
  if (['half', 'polovica', 'pol'].includes(value)) return Math.floor(available / 2);

  const parsed = parseInt(value.replace(/[\s_,]/g, ''), 10);
  if (Number.isNaN(parsed) || parsed <= 0) return null;
  return parsed;
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('bank')
    .setDescription('Keep money in the bank, where nobody can steal it')
    .addSubcommand(sub =>
      sub.setName('balance').setDescription('Show your cash and bank balance'))
    .addSubcommand(sub =>
      sub.setName('deposit').setDescription('Put money in the bank')
        .addStringOption(opt => opt.setName('amount')
          .setDescription('A number or "all"').setRequired(true)))
    .addSubcommand(sub =>
      sub.setName('withdraw').setDescription('Take money out of the bank')
        .addStringOption(opt => opt.setName('amount')
          .setDescription('A number or "all"').setRequired(true))),

  category: 'economy',
  guildOnly: true,

  execute: (interaction: ChatInputCommandInteraction) => withLock(`econ:${interaction.guildId}:${interaction.user.id}`, async () => {
    const guildId = interaction.guildId!;
    const userId = interaction.user.id;
    const sub = interaction.options.getSubcommand();

    const settings = await GuildSettings.findOne({ guildId });
    const economy = resolveEconomy(settings);
    const emoji = economy.currencyEmoji;

    if (!economy.bankEnabled) {
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xed4245)
          .setDescription('The bank is turned off on this server.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    let userData = await UserData.findOne({ odId: userId, guildId });
    if (!userData) {
      userData = await UserData.create({ odId: userId, guildId, bank: 0 });
    }

    const cash = userData.balance || 0;
    let bank = userData.bank || 0;

    if (economy.bankInterest > 0 && bank > 0) {
      const lastPaid = userData.lastBankInterest ? new Date(userData.lastBankInterest).getTime() : 0;
      const days = lastPaid ? Math.floor((Date.now() - lastPaid) / 86400000) : 1;

      if (days > 0) {
        const gained = Math.floor(bank * (economy.bankInterest / 100) * Math.min(days, 30));
        if (gained > 0) {
          bank += gained;
          await UserData.findOneAndUpdate(
            { odId: userId, guildId },
            { $set: { bank, lastBankInterest: new Date().toISOString() } }
          );
        }
      }
    }

    if (sub === 'balance') {
      await interaction.reply({
        embeds: [new EmbedBuilder()
          .setColor(0x57f287)
          .setTitle(`${emoji} ${interaction.user.username}'s account`)
          .addFields(
            { name: 'Cash', value: `${emoji} ${formatNumber(cash)}`, inline: true },
            { name: 'Bank', value: `${emoji} ${formatNumber(bank)}`, inline: true },
            { name: 'Total', value: `${emoji} ${formatNumber(cash + bank)}`, inline: true }
          )
          .setFooter({ text: 'Money in the bank cannot be stolen.' })]
      });
      return;
    }

    const raw = interaction.options.getString('amount', true);
    const isDeposit = sub === 'deposit';
    const available = isDeposit ? cash : bank;
    const amount = parseAmount(raw, available);

    if (amount === null) {
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xed4245)
          .setDescription('Give a positive number or `all`.')]
      });
      return;
    }

    if (available <= 0) {
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xed4245)
          .setDescription(isDeposit ? 'You have no cash.' : 'Your bank account is empty.')]
      });
      return;
    }

    if (amount > available) {
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xed4245)
          .setDescription(`You do not have that much. Available: ${emoji} **${formatNumber(available)}**.`)]
      });
      return;
    }

    const db = getDatabase();
    const sourceColumn = isDeposit ? 'balance' : 'bank';
    const destColumn = isDeposit ? 'bank' : 'balance';

    const rowWhere = { user_id: userId, guild_id: guildId };
    // One transaction: a failure after the debit must not leave the money in neither column.
    const moved = await db.transaction(async () => {
      if (!(await db.decrementIfAtLeast('user_data', sourceColumn, amount, rowWhere))) return false;
      if (!(await db.increment('user_data', { [destColumn]: amount }, rowWhere))) {
        await db.increment('user_data', { [sourceColumn]: amount }, rowWhere);
        return false;
      }
      return true;
    });

    if (!moved) {
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xed4245)
          .setDescription('Your balance changed in the meantime, please try again.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    await interaction.reply({
      embeds: [new EmbedBuilder()
        .setColor(0x57f287)
        .setDescription(
          isDeposit
            ? `You put ${emoji} **${formatNumber(amount)}** in the bank.`
            : `You took ${emoji} **${formatNumber(amount)}** out of the bank.`
        )
        .addFields(
          { name: 'Cash', value: `${emoji} ${formatNumber(isDeposit ? cash - amount : cash + amount)}`, inline: true },
          { name: 'Bank', value: `${emoji} ${formatNumber(isDeposit ? bank + amount : bank - amount)}`, inline: true }
        )]
    });
  })
};

export default command;
