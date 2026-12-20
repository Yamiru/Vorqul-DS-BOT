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
  PermissionFlagsBits,
  ThreadChannel,
  MessageFlags,
} from 'discord.js';
import type { Command } from '../../types.js';

async function closeSolvedThread(thread: ThreadChannel, actorId: string): Promise<void> {
  if (!thread.name.startsWith('[Solved]')) {
    await thread.setName(`[Solved] ${thread.name}`.slice(0, 100)).catch(() => {});
  }
  await thread.setLocked(true, `Marked as solved by ${actorId}`).catch(() => {});
  await thread.setArchived(true, `Marked as solved by ${actorId}`).catch(() => {});
}

export async function handleThreadSolveButton(interaction: ButtonInteraction): Promise<void> {
  if (!interaction.channel?.isThread()) {
    await interaction.reply({ content: '❌ This only works inside a thread.', flags: MessageFlags.Ephemeral });
    return;
  }

  const thread = interaction.channel as ThreadChannel;
  const ownerId = interaction.customId.slice('thread_solve_'.length);
  const canManage = interaction.memberPermissions?.has(PermissionFlagsBits.ManageThreads) ?? false;

  if (interaction.user.id !== ownerId && interaction.user.id !== thread.ownerId && !canManage) {
    await interaction.reply({
      content: '❌ Only the thread author or a moderator can mark this as solved.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.update({
    embeds: [
      new EmbedBuilder()
        .setColor(0x22c55e)
        .setTitle('✅ Marked as Solved')
        .setDescription(`Thread closed by <@${interaction.user.id}>.`),
    ],
    components: [],
  });

  await closeSolvedThread(thread, interaction.user.id);
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('solve')
    .setDescription('Mark this thread as solved or post a Solved button')
    .addBooleanOption((opt) =>
      opt
        .setName('button')
        .setDescription('Post a Solve button instead of closing immediately (default false)')
        .setRequired(false)
    ),

  category: 'utility',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    if (!interaction.channel?.isThread()) {
      await interaction.reply({
        content: '❌ `/solve` can only be used inside a thread or forum post.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const thread = interaction.channel as ThreadChannel;
    const postButton = interaction.options.getBoolean('button') ?? false;

    if (postButton) {
      const ownerId = thread.ownerId || interaction.user.id;
      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`thread_solve_${ownerId}`)
          .setLabel('Mark as Solved')
          .setEmoji('✅')
          .setStyle(ButtonStyle.Success)
      );
      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x5865f2)
            .setDescription('Got your answer? Click below to mark this thread as solved and close it.'),
        ],
        components: [row],
      });
      return;
    }

    const canManage = interaction.memberPermissions?.has(PermissionFlagsBits.ManageThreads) ?? false;
    if (interaction.user.id !== thread.ownerId && !canManage) {
      await interaction.reply({
        content: '❌ Only the thread author or a moderator can close this thread.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle('✅ Marked as Solved')
          .setDescription(`Thread closed by <@${interaction.user.id}>.`),
      ],
    });

    await closeSolvedThread(thread, interaction.user.id);
  },
};

export default command;
