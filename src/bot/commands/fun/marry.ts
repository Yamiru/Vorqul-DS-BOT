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
import { getDatabase } from '../../../utils/database.js';
import { withLock } from '../../../utils/moderation.js';
import type { Command } from '../../types.js';

async function findMarriage(guildId: string, userId: string) {
  const db = getDatabase();
  return (
    (await db.findOne('marriages', { guild_id: guildId, user1_id: userId })) ||
    db.findOne('marriages', { guild_id: guildId, user2_id: userId })
  );
}

export async function handleMarryButton(interaction: ButtonInteraction): Promise<void> {
  const parts = interaction.customId.split('_');
  // marry_accept_<proposerId>_<targetId> or marry_decline_<proposerId>_<targetId>
  const action = parts[1];
  const proposerId = parts[2];
  const targetId = parts[3];

  if (!interaction.guildId || !proposerId || !targetId) return;

  if (interaction.user.id !== targetId) {
    await interaction.reply({
      content: '❌ Only the person who was proposed to can respond.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (action === 'decline') {
    await interaction.update({
      embeds: [
        new EmbedBuilder()
          .setColor(0xef4444)
          .setTitle('💔 Proposal Declined')
          .setDescription(`<@${targetId}> declined <@${proposerId}>'s proposal.`),
      ],
      components: [],
    });
    return;
  }

  const db = getDatabase();
  const guildId = interaction.guildId;
  // Check and insert run under one lock so two accepts cannot marry the same person twice.
  const married = await withLock(`marry:${guildId}`, async () => {
    if ((await findMarriage(guildId, proposerId)) || (await findMarriage(guildId, targetId))) return false;
    await db.insert('marriages', {
      guild_id: guildId,
      user1_id: proposerId,
      user2_id: targetId,
      married_at: new Date().toISOString(),
    });
    return true;
  });
  if (!married) {
    await interaction.update({
      embeds: [
        new EmbedBuilder()
          .setColor(0xf59e0b)
          .setDescription('⚠️ One of you is already married!'),
      ],
      components: [],
    });
    return;
  }

  await interaction.update({
    embeds: [
      new EmbedBuilder()
        .setColor(0xf472b6)
        .setTitle('💍 Just Married!')
        .setDescription(`Congratulations <@${proposerId}> and <@${targetId}>! Wishing you all the best!`),
    ],
    components: [],
  });
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('marry')
    .setDescription('Propose, check marriage status, or divorce')
    .addSubcommand((sub) =>
      sub
        .setName('propose')
        .setDescription('Propose to another member')
        .addUserOption((opt) =>
          opt.setName('user').setDescription('Who to propose to').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('divorce').setDescription('End your current marriage')
    )
    .addSubcommand((sub) =>
      sub
        .setName('status')
        .setDescription('Check marriage status')
        .addUserOption((opt) =>
          opt.setName('user').setDescription('Member to check').setRequired(false)
        )
    ),

  category: 'fun',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const sub = interaction.options.getSubcommand();
    const db = getDatabase();

    if (sub === 'status') {
      const target = interaction.options.getUser('user') || interaction.user;
      const m = await findMarriage(guildId, target.id);
      if (!m) {
        await interaction.reply({
          content: `💭 ${target.id === interaction.user.id ? 'You are' : `<@${target.id}> is`} not married.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      const partnerId = m.user1_id === target.id ? m.user2_id : m.user1_id;
      const ts = m.married_at ? `<t:${Math.floor(new Date(m.married_at).getTime() / 1000)}:R>` : '';
      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xf472b6)
            .setTitle('💍 Marriage Status')
            .setDescription(`<@${target.id}> is married to <@${partnerId}> ${ts}`.trim()),
        ],
      });
      return;
    }

    if (sub === 'divorce') {
      const m = await findMarriage(guildId, interaction.user.id);
      if (!m) {
        await interaction.reply({ content: '❌ You are not married.', flags: MessageFlags.Ephemeral });
        return;
      }
      const partnerId = m.user1_id === interaction.user.id ? m.user2_id : m.user1_id;
      await db.delete('marriages', { guild_id: guildId, user1_id: m.user1_id });
      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x64748b)
            .setTitle('💔 Divorced')
            .setDescription(`<@${interaction.user.id}> and <@${partnerId}> are no longer married.`),
        ],
      });
      return;
    }

    // propose
    const target = interaction.options.getUser('user', true);
    if (target.bot || target.id === interaction.user.id) {
      await interaction.reply({
        content: '❌ You cannot propose to yourself or a bot.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (await findMarriage(guildId, interaction.user.id)) {
      await interaction.reply({ content: '❌ You are already married!', flags: MessageFlags.Ephemeral });
      return;
    }
    if (await findMarriage(guildId, target.id)) {
      await interaction.reply({ content: `❌ <@${target.id}> is already married!`, flags: MessageFlags.Ephemeral });
      return;
    }

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`marry_accept_${interaction.user.id}_${target.id}`)
        .setLabel('Accept 💍')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`marry_decline_${interaction.user.id}_${target.id}`)
        .setLabel('Decline')
        .setStyle(ButtonStyle.Secondary)
    );

    await interaction.reply({
      content: `<@${target.id}>`,
      embeds: [
        new EmbedBuilder()
          .setColor(0xf472b6)
          .setTitle('💍 Marriage Proposal')
          .setDescription(`<@${interaction.user.id}> is proposing to <@${target.id}>! Do you accept?`),
      ],
      components: [row],
    });
  },
};

export default command;
