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
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  Message,
  MessageFlags
} from 'discord.js';
import { UserData, GuildSettings } from '../../../../utils/models.js';
import { resolveEconomy } from '../../../../shared/featureConfig.js';
import { formatNumber, randomInt } from '../../../../utils/helpers.js';
import { getDatabase } from '../../../../utils/database.js';
import type { Command } from '../../../types.js';
import { suppress } from '../../../../utils/suppress.js';
import { logger } from '../../../../utils/logger.js';

const JOIN_WINDOW_MS = 60_000;
const MIN_CREW = 2;
const MAX_CREW = 10;

const active = new Set<string>();

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('heist')
    .setDescription('Organise a group heist, more people means a better chance')
    .addIntegerOption(opt => opt.setName('deposit')
      .setDescription('How much each member puts in').setMinValue(50).setMaxValue(100000).setRequired(true)),

  category: 'economy',
  guildOnly: true,
  cooldown: 900,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const stake = interaction.options.getInteger('deposit', true);

    const settings = await GuildSettings.findOne({ guildId });
    const emoji = resolveEconomy(settings).currencyEmoji;

    if (active.has(guildId)) {
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xed4245)
          .setDescription('A heist is already running on this server. Wait until it ends.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const leaderData = await UserData.findOne({ odId: interaction.user.id, guildId });
    if ((leaderData?.balance || 0) < stake) {
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xed4245)
          .setDescription(`You do not have enough cash for the ${emoji} **${formatNumber(stake)}** stake.`)],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    active.add(guildId);

    const crew = new Map<string, string>([[interaction.user.id, interaction.user.username]]);

    const buildEmbed = (closed = false) => new EmbedBuilder()
      .setColor(closed ? 0x949ba4 : 0xfee75c)
      .setTitle('🏦 A heist is being planned')
      .setDescription(
        `${interaction.user} is gathering a crew.\n` +
        `**Stake:** ${emoji} ${formatNumber(stake)} per person\n` +
        `**People needed:** at least ${MIN_CREW}\n\n` +
        `**Crew (${crew.size}/${MAX_CREW}):**\n${[...crew.values()].map(n => `• ${n}`).join('\n')}`
      )
      .setFooter({ text: closed ? 'Sign-up closed' : 'Sign-up is open for 60 seconds' });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('heist_join').setLabel('Join').setStyle(ButtonStyle.Success).setEmoji('💼')
    );

    let panel: Message;
    try {
      await interaction.reply({ embeds: [buildEmbed()], components: [row] });
      panel = (await interaction.fetchReply()) as Message;
    } catch (error) {
      // No panel means no collector, so nothing would ever clear the flag and the server could never start a heist again.
      active.delete(guildId);
      throw error;
    }

    const collector = panel.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: JOIN_WINDOW_MS
    });

    collector.on('collect', async (button) => {
      if (button.customId !== 'heist_join') return;

      if (crew.has(button.user.id)) {
        await button.reply({ content: 'You are already in the crew.', flags: MessageFlags.Ephemeral });
        return;
      }
      if (crew.size >= MAX_CREW) {
        await button.reply({ content: 'The crew is full.', flags: MessageFlags.Ephemeral });
        return;
      }

      const data = await UserData.findOne({ odId: button.user.id, guildId });
      if ((data?.balance || 0) < stake) {
        await button.reply({ content: `You do not have enough cash for the ${emoji} ${formatNumber(stake)} stake.`, flags: MessageFlags.Ephemeral });
        return;
      }

      // Two clicks can pass the first checks together while the balance is read.
      if (crew.has(button.user.id) || crew.size >= MAX_CREW) {
        await button.deferUpdate().catch(suppress('heist'));
        return;
      }

      crew.set(button.user.id, button.user.username);
      await button.update({ embeds: [buildEmbed()], components: [row] });
    });

    collector.on('end', async () => {
      active.delete(guildId);

      // Stakes already taken but not yet decided: refunded if something throws before the outcome is known.
      let heldStakes: string[] = [];
      let outcomeKnown = false;

      try {
        await panel.edit({ embeds: [buildEmbed(true)], components: [] }).catch(suppress('heist'));

        if (crew.size < MIN_CREW) {
          await interaction.followUp({
            embeds: [new EmbedBuilder().setColor(0xed4245)
              .setTitle('🏦 Heist called off')
              .setDescription(`Only ${crew.size} joined and at least ${MIN_CREW} are needed. Nobody lost anything.`)]
          });
          return;
        }

        const confirmed: string[] = [];
        for (const userId of crew.keys()) {
          const data = await UserData.findOne({ odId: userId, guildId });
          if ((data?.balance || 0) >= stake) confirmed.push(userId);
        }

        if (confirmed.length < MIN_CREW) {
          await interaction.followUp({
            embeds: [new EmbedBuilder().setColor(0xed4245)
              .setTitle('🏦 Heist called off')
              .setDescription('Some of the crew no longer had the money. Nobody lost anything.')]
          });
          return;
        }

        const paid: string[] = [];
        for (const userId of confirmed) {
          const taken = await getDatabase().decrementIfAtLeast('user_data', 'balance', stake, {
            user_id: userId,
            guild_id: guildId
          });
          if (taken) paid.push(userId);
        }

        if (paid.length < MIN_CREW) {
          for (const userId of paid) {
            await UserData.findOneAndUpdate({ odId: userId, guildId }, { $inc: { balance: stake } }, { upsert: true });
          }
          await interaction.followUp({
            embeds: [new EmbedBuilder().setColor(0xed4245)
              .setTitle('🏦 Heist called off')
              .setDescription('Some of the crew no longer had the money. Nobody lost anything.')]
          });
          return;
        }
        confirmed.splice(0, confirmed.length, ...paid);
        heldStakes = [...paid];

        const chance = Math.min(0.8, 0.3 + confirmed.length * 0.06);
        const success = Math.random() < chance;
        const pot = stake * confirmed.length;
        outcomeKnown = true;

        if (!success) {
          await interaction.followUp({
            embeds: [new EmbedBuilder()
              .setColor(0xed4245)
              .setTitle('🚨 The heist failed')
              .setDescription(
                `Security was faster. The crew lost the whole stake of ${emoji} **${formatNumber(pot)}**.\n\n` +
                `The chance of success was ${Math.round(chance * 100)}%.`
              )]
          });
          return;
        }

        const multiplier = randomInt(15, 30) / 10;
        const payout = Math.floor((pot * multiplier) / confirmed.length);

        for (const userId of confirmed) {
          try {
            await UserData.findOneAndUpdate({ odId: userId, guildId }, { $inc: { balance: payout } }, { upsert: true });
          } catch (error) {
            logger.error(`Heist payout failed for ${userId} in ${guildId} (${payout} coins owed):`, error as Error);
          }
        }

        await interaction.followUp({
          embeds: [new EmbedBuilder()
            .setColor(0x57f287)
            .setTitle('💰 The heist worked')
            .setDescription(
              `The crew (${confirmed.length}) split ${emoji} **${formatNumber(payout * confirmed.length)}**.\n` +
              `Each member got ${emoji} **${formatNumber(payout)}** (the stake was ${formatNumber(stake)}).\n\n` +
              `The chance of success was ${Math.round(chance * 100)}%.`
            )
            .addFields({ name: 'Crew', value: confirmed.map(id => `<@${id}>`).join(', ') })]
        });
      } catch (error) {
        logger.error('Heist resolution error:', error);
        if (!outcomeKnown) {
          for (const userId of heldStakes) {
            await UserData.findOneAndUpdate({ odId: userId, guildId }, { $inc: { balance: stake } }, { upsert: true })
              .catch((refundError) => logger.error(`Heist refund failed for ${userId} (${stake} coins owed):`, refundError as Error));
          }
        }
      }
    });
  }
};

export default command;
