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
  PermissionFlagsBits,
  ChannelType,
  MessageFlags,
} from 'discord.js';
import { getDatabase } from '../../../utils/database.js';
import { sendQotdForGuild } from '../../modules/qotd.js';
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('qotd')
    .setDescription('Configure Question of the Day')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub
        .setName('setup')
        .setDescription('Enable daily Question of the Day in a channel')
        .addChannelOption((opt) =>
          opt
            .setName('channel')
            .setDescription('Target text channel')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true)
        )
        .addIntegerOption((opt) =>
          opt
            .setName('hour')
            .setDescription('UTC hour to post (0-23, default 12)')
            .setMinValue(0)
            .setMaxValue(23)
            .setRequired(false)
        )
        .addBooleanOption((opt) =>
          opt
            .setName('thread')
            .setDescription('Automatically open a discussion thread (default true)')
            .setRequired(false)
        )
    )
    .addSubcommand((sub) => sub.setName('disable').setDescription('Disable Question of the Day'))
    .addSubcommand((sub) => sub.setName('test').setDescription('Post a Question of the Day right now')),

  category: 'admin',
  permissions: [PermissionFlagsBits.ManageGuild],
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const sub = interaction.options.getSubcommand();
    const db = getDatabase();

    if (sub === 'setup') {
      const channel = interaction.options.getChannel('channel', true);
      const hour = interaction.options.getInteger('hour') ?? 12;
      const createThread = interaction.options.getBoolean('thread') ?? true;

      await db.upsert(
        'qotd_configs',
        {
          guild_id: guildId,
          channel_id: channel.id,
          enabled: true,
          hour,
          create_thread: createThread,
        },
        ['guild_id']
      );

      await interaction.reply({
        content: `✅ Question of the Day enabled in <#${channel.id}> at **${String(hour).padStart(2, '0')}:00 UTC**.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'disable') {
      const existing = await db.findOne('qotd_configs', { guild_id: guildId });
      if (!existing) {
        await interaction.reply({ content: 'ℹ️ QOTD is not configured.', flags: MessageFlags.Ephemeral });
        return;
      }
      await db.update('qotd_configs', { enabled: false }, { guild_id: guildId });
      await interaction.reply({ content: '✅ Question of the Day disabled.', flags: MessageFlags.Ephemeral });
      return;
    }

    // test
    const cfg = await db.findOne<any>('qotd_configs', { guild_id: guildId });
    if (!cfg) {
      await interaction.reply({
        content: '❌ Run `/qotd setup` first to choose a channel.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const ok = await sendQotdForGuild(interaction.client, cfg);
    await interaction.reply({
      content: ok ? `✅ Posted Question of the Day in <#${cfg.channel_id}>.` : '❌ Could not post in the configured channel.',
      flags: MessageFlags.Ephemeral,
    });
  },
};

export default command;
