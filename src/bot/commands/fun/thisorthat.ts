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
  ButtonInteraction,
} from 'discord.js';
import type { Command } from '../../types.js';

const PRESETS: Array<[string, string]> = [
  ['Reheated pizza 🍕', 'Cold pasta 🍝'],
  ['Shower at night 🌙', 'Shower in the morning 🚿'],
  ['Loud neighbour, good wifi 📶', 'Quiet neighbour, bad wifi 🔇'],
  ['Walk 40 minutes 🚶', 'Wait 20 for the bus 🚌'],
  ['Group project alone 📝', 'Group project with five people 👥'],
  ['Window seat 🪟', 'Aisle seat 🚪'],
  ['Always early 🕗', 'Always just in time ⏱️'],
  ['Cold coffee ☕', 'Warm cola 🥤'],
  ['Win the game, sleep 4 hours 🎮', 'Lose the game, sleep 8 hours 🛏️'],
  ['Last slice, shared 🍕', 'Last slice, yours alone 😶'],
];

interface VoteBucket {
  aLabel: string;
  bLabel: string;
  a: Set<string>;
  b: Set<string>;
}

const votes = new Map<string, VoteBucket>();

function renderPoll(bucket: VoteBucket) {
  const total = bucket.a.size + bucket.b.size;
  const pctA = total ? Math.round((bucket.a.size / total) * 100) : 50;
  const pctB = total ? 100 - pctA : 50;
  const blocksA = Math.round(pctA / 10);
  const bar = '🟦'.repeat(blocksA) + '🟥'.repeat(10 - blocksA);

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('⚖️ This or That?')
    .setDescription(
      `🟦 **${bucket.aLabel}** — ${bucket.a.size} (${total ? pctA : 0}%)\n` +
      `🟥 **${bucket.bLabel}** — ${bucket.b.size} (${total ? pctB : 0}%)\n\n` +
      `${bar}\nTotal votes: **${total}**`
    );

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('tot_a').setLabel(bucket.aLabel.slice(0, 80)).setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('tot_b').setLabel(bucket.bLabel.slice(0, 80)).setStyle(ButtonStyle.Danger)
  );

  return { embed, components: [row] };
}

export async function handleThisOrThatButton(interaction: ButtonInteraction): Promise<void> {
  const msgId = interaction.message.id;
  let bucket = votes.get(msgId);

  if (!bucket) {
    const btns = (interaction.message.components?.[0] as any)?.components || [];
    bucket = {
      aLabel: btns[0]?.label || 'Option A',
      bLabel: btns[1]?.label || 'Option B',
      a: new Set(),
      b: new Set(),
    };
    votes.set(msgId, bucket);
    if (votes.size > 2000) {
      const first = votes.keys().next().value;
      if (first) votes.delete(first);
    }
  }

  if (interaction.customId === 'tot_a') {
    bucket.b.delete(interaction.user.id);
    bucket.a.add(interaction.user.id);
  } else {
    bucket.a.delete(interaction.user.id);
    bucket.b.add(interaction.user.id);
  }

  await interaction.update(renderPoll(bucket));
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('thisorthat')
    .setDescription('Start a quick This or That community vote')
    .addStringOption((opt) => opt.setName('option1').setDescription('First choice').setMaxLength(80).setRequired(false))
    .addStringOption((opt) => opt.setName('option2').setDescription('Second choice').setMaxLength(80).setRequired(false)),

  category: 'fun',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const o1 = interaction.options.getString('option1')?.trim();
    const o2 = interaction.options.getString('option2')?.trim();
    const [aLabel, bLabel] = o1 && o2 ? [o1, o2] : PRESETS[Math.floor(Math.random() * PRESETS.length)];

    const bucket: VoteBucket = { aLabel, bLabel, a: new Set(), b: new Set() };
    const msg = await interaction.reply({ ...renderPoll(bucket), fetchReply: true });
    votes.set(msg.id, bucket);
  },
};

export default command;
