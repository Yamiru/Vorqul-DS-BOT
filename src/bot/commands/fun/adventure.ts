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
  MessageFlags,
} from 'discord.js';
import { UserData } from '../../../utils/models.js';
import type { Command } from '../../types.js';

const COOLDOWN_MS = 5 * 60_000;
const cooldowns = new Map<string, number>();

interface Monster {
  name: string;
  emoji: string;
  hp: number;
  rewardCoins: number;
  rewardXp: number;
}

const MONSTERS: Monster[] = [
  { name: 'Mould in the Fridge', emoji: '🟢', hp: 30, rewardCoins: 80, rewardXp: 25 },
  { name: 'The Courtyard Dog', emoji: '🐺', hp: 50, rewardCoins: 140, rewardXp: 40 },
  { name: 'Night Porter', emoji: '🗝️', hp: 75, rewardCoins: 220, rewardXp: 65 },
  { name: 'Boiler Dragon', emoji: '🐉', hp: 100, rewardCoins: 350, rewardXp: 100 },
];

interface Encounter {
  userId: string;
  guildId: string;
  monster: Monster;
  monsterHp: number;
  playerHp: number;
}

const encounters = new Map<string, Encounter>();

function renderEncounter(enc: Encounter) {
  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`🗡️ Adventure — ${enc.monster.emoji} ${enc.monster.name}`)
    .setDescription(
      `**Your HP:** ❤️ ${enc.playerHp}/100\n` +
      `**${enc.monster.name} HP:** 💀 ${enc.monsterHp}/${enc.monster.hp}\n\n` +
      `Reward: **+${enc.monster.rewardCoins} coins** · **+${enc.monster.rewardXp} XP**`
    );

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`adv_attack_${enc.userId}`).setLabel('Attack').setEmoji('⚔️').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId(`adv_heal_${enc.userId}`).setLabel('Potion').setEmoji('🧪').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`adv_flee_${enc.userId}`).setLabel('Flee').setStyle(ButtonStyle.Secondary)
  );

  return { embed, components: [row] };
}

export async function handleAdventureButton(interaction: ButtonInteraction): Promise<void> {
  const parts = interaction.customId.split('_');
  const action = parts[1];
  const ownerId = parts[2];

  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: '❌ This is not your adventure!', flags: MessageFlags.Ephemeral });
    return;
  }

  const key = interaction.message.id;
  const enc = encounters.get(key);
  if (!enc) {
    await interaction.reply({ content: '⌛ This adventure has already ended.', flags: MessageFlags.Ephemeral });
    return;
  }

  if (action === 'flee') {
    encounters.delete(key);
    await interaction.update({
      embeds: [new EmbedBuilder().setColor(0x64748b).setTitle('🏃 Fled!').setDescription('You escaped safely.')],
      components: [],
    });
    return;
  }

  if (action === 'heal') {
    const heal = 20 + Math.floor(Math.random() * 16);
    enc.playerHp = Math.min(100, enc.playerHp + heal);
  } else {
    const dmg = 18 + Math.floor(Math.random() * 18);
    enc.monsterHp = Math.max(0, enc.monsterHp - dmg);
  }

  if (enc.monsterHp <= 0) {
    encounters.delete(key);
    await UserData.findOneAndUpdate(
      { odId: enc.userId, guildId: enc.guildId },
      { $inc: { balance: enc.monster.rewardCoins, xp: enc.monster.rewardXp, totalXp: enc.monster.rewardXp } },
      { upsert: true }
    );
    await interaction.update({
      embeds: [
        new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle(`🏆 Victory against ${enc.monster.name}!`)
          .setDescription(`You defeated ${enc.monster.emoji} **${enc.monster.name}** and earned **+${enc.monster.rewardCoins} coins** and **+${enc.monster.rewardXp} XP**!`),
      ],
      components: [],
    });
    return;
  }

  // Monster counter-attacks
  const enemyDmg = 10 + Math.floor(Math.random() * 16);
  enc.playerHp = Math.max(0, enc.playerHp - enemyDmg);

  if (enc.playerHp <= 0) {
    encounters.delete(key);
    await interaction.update({
      embeds: [
        new EmbedBuilder()
          .setColor(0xef4444)
          .setTitle('💀 Defeated!')
          .setDescription(`${enc.monster.emoji} **${enc.monster.name}** knocked you out. Rest up and try again!`),
      ],
      components: [],
    });
    return;
  }

  await interaction.update(renderEncounter(enc));
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('adventure')
    .setDescription('Embark on a quick RPG dungeon encounter for coins and XP'),

  category: 'fun',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const cdKey = `${guildId}:${interaction.user.id}`;
    const last = cooldowns.get(cdKey) || 0;
    const now = Date.now();

    if (now - last < COOLDOWN_MS) {
      const left = Math.ceil((COOLDOWN_MS - (now - last)) / 1000);
      await interaction.reply({
        content: `⏳ You are resting from your last adventure. Try again in **${left}s**.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    cooldowns.set(cdKey, now);
    const monster = MONSTERS[Math.floor(Math.random() * MONSTERS.length)];
    const enc: Encounter = {
      userId: interaction.user.id,
      guildId,
      monster,
      monsterHp: monster.hp,
      playerHp: 100,
    };

    const msg = await interaction.reply({ ...renderEncounter(enc), fetchReply: true });
    encounters.set(msg.id, enc);
    if (encounters.size > 2000) {
      const first = encounters.keys().next().value;
      if (first) encounters.delete(first);
    }
  },
};

export default command;
