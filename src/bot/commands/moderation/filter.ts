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
  PermissionFlagsBits,
  MessageFlags
} from 'discord.js';
import { getDatabase } from '../../../utils/database.js';
import { GuildSettings } from '../../../utils/models.js';

export default {
  data: new SlashCommandBuilder()
    .setName('filter')
    .setDescription('Manage the banned-word filter')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand(sub =>
      sub.setName('add')
        .setDescription('Add a word to the filter')
        .addStringOption(opt =>
          opt.setName('word')
            .setDescription('Word to filter')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('remove')
        .setDescription('Remove a word from the filter')
        .addStringOption(opt =>
          opt.setName('word')
            .setDescription('Word to remove')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('list')
        .setDescription('Show all filtered words')
    )
    .addSubcommand(sub =>
      sub.setName('clear')
        .setDescription('Clear all filtered words')
    )
    .addSubcommand(sub =>
      sub.setName('settings')
        .setDescription('Filter settings')
        .addStringOption(opt =>
          opt.setName('action')
            .setDescription('What to do when a word is found')
            .addChoices(
              { name: 'Delete message', value: 'delete' },
              { name: 'Delete + Warning', value: 'warn' },
              { name: 'Delete + Mute', value: 'mute' }
            )
        )
        .addRoleOption(opt =>
          opt.setName('bypass')
            .setDescription('Role that bypasses the filter')
        )
        .addChannelOption(opt =>
          opt.setName('log')
            .setDescription('Channel for filter logs')
        )
    ),

  category: 'moderation',
  guildOnly: true,
  permissions: [PermissionFlagsBits.ManageGuild],

  async execute(interaction: ChatInputCommandInteraction) {
    const subcommand = interaction.options.getSubcommand();
    const db = getDatabase();

    if (subcommand === 'add') {
      const word = interaction.options.getString('word', true).toLowerCase();

      const existing = await db.findOne('filter_words', {
        guild_id: interaction.guildId,
        word: word
      });

      if (existing) {
        return interaction.reply({
          content: '❌ This word is already in the filter.',
          flags: MessageFlags.Ephemeral
        });
      }

      await db.insert('filter_words', {
        guild_id: interaction.guildId,
        word: word
      });

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle('✅ Word added')
            .setDescription(`\`${word}\` has been added to the filter.`)
            .setColor(0x00FF00)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'remove') {
      const word = interaction.options.getString('word', true).toLowerCase();

      const deleted = await db.delete('filter_words', {
        guild_id: interaction.guildId,
        word: word
      });

      if (!deleted) {
        return interaction.reply({
          content: '❌ That word is not in the filter.',
          flags: MessageFlags.Ephemeral
        });
      }

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle('✅ Word removed')
            .setDescription(`\`${word}\` has been removed from the filter.`)
            .setColor(0x00FF00)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'list') {
      const words = await db.find('filter_words', { guild_id: interaction.guildId });

      if (words.length === 0) {
        return interaction.reply({
          content: '📭 The filter is empty.',
          flags: MessageFlags.Ephemeral
        });
      }

      const wordList = words.map((w: any) => `\`${w.word}\``).join(', ');

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle('🚫 Filtered words')
            .setDescription(wordList.length > 4000 ?
              wordList.substring(0, 4000) + '...' : wordList)
            .setFooter({ text: `Celkom: ${words.length} slov` })
            .setColor(0xFF6B6B)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'clear') {
      await db.delete('filter_words', { guild_id: interaction.guildId });

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle('🗑️ Filter cleared')
            .setDescription('All words have been removed from the filter.')
            .setColor(0xFF6B6B)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'settings') {
      const action = interaction.options.getString('action');
      const bypassRole = interaction.options.getRole('bypass');
      const logChannel = interaction.options.getChannel('log');

      const settings = await GuildSettings.findOne({ guildId: interaction.guildId }) || {};
      const filterConfig = settings.filter || { enabled: true };

      if (action) filterConfig.action = action;
      if (bypassRole) filterConfig.bypassRole = bypassRole.id;
      if (logChannel) filterConfig.logChannel = logChannel.id;

      await GuildSettings.updateOne(
        { guildId: interaction.guildId },
        { $set: { filter: filterConfig } },
        { upsert: true }
      );

      const embed = new EmbedBuilder()
        .setTitle('⚙️ Filter settings')
        .setColor(0x3498DB);

      if (action) embed.addFields({ name: 'Action', value: action, inline: true });
      if (bypassRole) embed.addFields({ name: 'Bypass role', value: `<@&${bypassRole.id}>`, inline: true });
      if (logChannel) embed.addFields({ name: 'Log channel', value: `<#${logChannel.id}>`, inline: true });

      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
  }
};
