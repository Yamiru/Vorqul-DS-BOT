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
  ModalBuilder,
  ModalSubmitInteraction,
  TextInputBuilder,
  TextInputStyle,
  MessageFlags,
} from 'discord.js';
import { UserData } from '../../../utils/models.js';
import { loadQuests } from '../../modules/activity.js';
import { logger } from '../../../utils/logger.js';
import { WORDLE_GUESSES } from '../../../utils/wordleWords.js';
import type { Command } from '../../types.js';

const WORDS = [
  'APPLE', 'BRAVE', 'CLOUD', 'DREAM', 'EAGLE', 'FLAME', 'GRAPE', 'HEART',
  'INDEX', 'JOKER', 'KNIFE', 'LIGHT', 'MAGIC', 'NIGHT', 'OCEAN', 'PEARL',
  'QUEST', 'RIVER', 'SOLAR', 'TIGER', 'UNITY', 'VIVID', 'WHALE', 'XENON',
  'YOUTH', 'ZEBRA', 'STORM', 'CROWN', 'SPARK', 'FROST', 'BLAZE', 'CHARM',
];

const DAILY_REWARD = 300;
const MAX_GUESSES = 6;

interface GameState {
  date: string;
  target: string;
  guesses: string[];
  solved: boolean;
  rewarded: boolean;
}

const games = new Map<string, GameState>();

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function dailyWord(date: string): string {
  let n = 0;
  for (let i = 0; i < date.length; i++) n = (n * 31 + date.charCodeAt(i)) >>> 0;
  return WORDS[n % WORDS.length];
}

function getOrCreateGame(userId: string): GameState {
  const date = todayKey();
  const key = `${userId}:${date}`;
  let state = games.get(key);
  if (!state) {
    // Prune stale days if map grows
    if (games.size > 5000) {
      for (const [k, v] of games) {
        if (v.date !== date) games.delete(k);
      }
    }
    state = { date, target: dailyWord(date), guesses: [], solved: false, rewarded: false };
    games.set(key, state);
  }
  return state;
}

function scoreGuess(guess: string, target: string): string {
  const result = Array(5).fill('⬛');
  const remaining = target.split('');

  for (let i = 0; i < 5; i++) {
    if (guess[i] === target[i]) {
      result[i] = '🟩';
      remaining[i] = '';
    }
  }
  for (let i = 0; i < 5; i++) {
    if (result[i] === '🟩') continue;
    const idx = remaining.indexOf(guess[i]);
    if (idx !== -1) {
      result[i] = '🟨';
      remaining[idx] = '';
    }
  }
  return `${result.join('')} \`${guess}\``;
}

function renderBoard(state: GameState) {
  const rows = state.guesses.map((g) => scoreGuess(g, state.target));
  for (let i = rows.length; i < MAX_GUESSES; i++) {
    rows.push('⬜⬜⬜⬜⬜');
  }

  const finished = state.solved || state.guesses.length >= MAX_GUESSES;
  let footer = `Guesses: ${state.guesses.length}/${MAX_GUESSES}`;
  if (state.solved) footer = `🎉 Solved in ${state.guesses.length}/${MAX_GUESSES}! (+${DAILY_REWARD} coins)`;
  else if (finished) footer = `💀 Out of guesses! The word was **${state.target}**.`;

  const embed = new EmbedBuilder()
    .setColor(state.solved ? 0x22c55e : finished ? 0xef4444 : 0x5865f2)
    .setTitle(`🟩 Daily Wordle (${state.date})`)
    .setDescription(`${rows.join('\n')}\n\n${footer}`);

  const components = finished
    ? []
    : [
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`wordle_guess_${state.date}`)
            .setLabel('Guess Word')
            .setStyle(ButtonStyle.Primary)
        ),
      ];

  return { embed, components };
}

export async function handleWordleInteraction(
  interaction: ButtonInteraction | ModalSubmitInteraction
): Promise<void> {
  if (interaction.isButton()) {
    const modal = new ModalBuilder()
      .setCustomId(`wordle_modal_${todayKey()}`)
      .setTitle('Daily Wordle')
      .addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId('word')
            .setLabel('Enter a 5-letter English word')
            .setStyle(TextInputStyle.Short)
            .setMinLength(5)
            .setMaxLength(5)
            .setRequired(true)
        )
      );
    await interaction.showModal(modal);
    return;
  }

  const raw = interaction.fields.getTextInputValue('word').trim().toUpperCase();
  if (!/^[A-Z]{5}$/.test(raw)) {
    await interaction.reply({
      content: '❌ Please enter exactly 5 letters (A-Z).',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (!WORDLE_GUESSES.has(raw.toLowerCase()) && !WORDS.includes(raw)) {
    await interaction.reply({
      content: '❌ That is not in the word list. This guess did not count.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const state = getOrCreateGame(interaction.user.id);
  if (state.solved || state.guesses.length >= MAX_GUESSES) {
    const { embed } = renderBoard(state);
    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    return;
  }

  state.guesses.push(raw);
  if (raw === state.target) {
    state.solved = true;
    if (!state.rewarded && interaction.guildId) {
      state.rewarded = true;
      // The daily claim is stored in the quest record, so a bot restart cannot hand out the reward twice.
      try {
        const quests = await loadQuests(interaction.guildId, interaction.user.id, new Date());
        const claimKey = `wordle_${state.date}`;
        if (!quests.claimedQuests.includes(claimKey)) {
          quests.claimedQuests.push(claimKey);
          await quests.save();
          await UserData.findOneAndUpdate(
            { odId: interaction.user.id, guildId: interaction.guildId },
            { $inc: { balance: DAILY_REWARD } },
            { upsert: true }
          );
        }
      } catch (error) {
        logger.error('wordle reward failed:', error as Error);
      }
    }
  }

  const { embed, components } = renderBoard(state);
  await interaction.reply({ embeds: [embed], components, flags: MessageFlags.Ephemeral });
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('wordle')
    .setDescription('Play today\'s 5-letter Daily Wordle for coins'),

  category: 'fun',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const state = getOrCreateGame(interaction.user.id);
    const { embed, components } = renderBoard(state);
    await interaction.reply({ embeds: [embed], components, flags: MessageFlags.Ephemeral });
  },
};

export default command;
