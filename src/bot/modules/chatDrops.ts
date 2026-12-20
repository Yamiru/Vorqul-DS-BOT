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
  Message,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ButtonInteraction,
  MessageFlags,
} from 'discord.js';
import { UserData } from '../../utils/models.js';
import { logger } from '../../utils/logger.js';

const DROP_COOLDOWN_MS = 12 * 60_000;
const MIN_MESSAGES_BETWEEN = 15;
const DROP_CHANCE = 0.05;

const channelState = new Map<string, { lastDrop: number; messages: number }>();
const claimedDrops = new Set<string>();

export async function maybeTriggerChatDrop(message: Message, settings: any): Promise<void> {
  if (!message.guild || message.author.bot) return;
  if (settings?.modules?.economy === false) return;
  if (!('send' in message.channel)) return;

  const now = Date.now();
  const st = channelState.get(message.channel.id) || { lastDrop: 0, messages: 0 };
  st.messages++;

  if (now - st.lastDrop < DROP_COOLDOWN_MS || st.messages < MIN_MESSAGES_BETWEEN) {
    channelState.set(message.channel.id, st);
    return;
  }

  if (Math.random() > DROP_CHANCE) {
    channelState.set(message.channel.id, st);
    return;
  }

  st.lastDrop = now;
  st.messages = 0;
  channelState.set(message.channel.id, st);

  const amount = 50 + Math.floor(Math.random() * 151); // 50 - 200 coins
  const dropId = `${message.channel.id}_${now}`;

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`chatdrop_claim_${dropId}_${amount}`)
      .setLabel(`Claim ${amount} Coins`)
      .setStyle(ButtonStyle.Success)
      .setEmoji('🎁')
  );

  try {
    await (message.channel as any).send({
      embeds: [
        new EmbedBuilder()
          .setColor(0xf59e0b)
          .setTitle('🎁 Mystery Coin Drop!')
          .setDescription(`A wild chest of **${amount} coins** appeared! First person to click claims it.`),
      ],
      components: [row],
    });
  } catch (error) {
    logger.debug('chatDrops: failed to send drop', error);
  }
}

export async function handleChatDropClaim(interaction: ButtonInteraction): Promise<void> {
  // chatdrop_claim_<channelId>_<ts>_<amount>
  const parts = interaction.customId.split('_');
  const amount = Number(parts[parts.length - 1]);
  const dropKey = interaction.message.id;

  if (!interaction.guildId || !Number.isFinite(amount) || amount <= 0) return;

  if (claimedDrops.has(dropKey)) {
    await interaction.reply({
      content: '❌ Someone already claimed this drop!',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  claimedDrops.add(dropKey);
  if (claimedDrops.size > 2000) {
    const first = claimedDrops.values().next().value;
    if (first) claimedDrops.delete(first);
  }

  await UserData.findOneAndUpdate(
    { odId: interaction.user.id, guildId: interaction.guildId },
    { $inc: { balance: amount } },
    { upsert: true }
  );

  await interaction.update({
    embeds: [
      new EmbedBuilder()
        .setColor(0x22c55e)
        .setTitle('🎁 Drop Claimed!')
        .setDescription(`<@${interaction.user.id}> claimed **${amount} coins**!`),
    ],
    components: [],
  });
}
