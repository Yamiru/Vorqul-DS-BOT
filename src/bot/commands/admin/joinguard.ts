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
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('joinguard')
    .setDescription('Configure new-account risk alerts and anti-evasion')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) =>
      sub
        .setName('setup')
        .setDescription('Enable Join Risk Guard alerts in a mod channel')
        .addChannelOption((opt) =>
          opt
            .setName('channel')
            .setDescription('Mod alert channel')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
        .addIntegerOption((opt) =>
          opt
            .setName('min_age_days')
            .setDescription('Flag accounts younger than N days (default 7)')
            .setMinValue(1)
            .setMaxValue(365)
            .setRequired(false)
        )
        .addBooleanOption((opt) =>
          opt
            .setName('require_avatar')
            .setDescription('Flag accounts with default Discord avatar (default false)')
            .setRequired(false)
        )
    )
    .addSubcommand((sub) => sub.setName('disable').setDescription('Disable Join Risk Guard alerts')),

  category: 'admin',
  permissions: [PermissionFlagsBits.ManageGuild],
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const sub = interaction.options.getSubcommand();
    const db = getDatabase();

    if (sub === 'disable') {
      await db.upsert('join_guard_configs', { guild_id: guildId, enabled: false }, ['guild_id']);
      await interaction.reply({ content: '✅ Join Risk Guard disabled.', flags: MessageFlags.Ephemeral });
      return;
    }

    const channel = interaction.options.getChannel('channel', true);
    const minAgeDays = interaction.options.getInteger('min_age_days') ?? 7;
    const requireAvatar = interaction.options.getBoolean('require_avatar') ?? false;

    await db.upsert(
      'join_guard_configs',
      {
        guild_id: guildId,
        enabled: true,
        log_channel_id: channel.id,
        min_age_days: minAgeDays,
        require_avatar: requireAvatar,
      },
      ['guild_id']
    );

    await interaction.reply({
      content: `🛡️ Join Risk Guard enabled in <#${channel.id}> (min age: **${minAgeDays}d**, require avatar: **${requireAvatar ? 'yes' : 'no'}**).`,
      flags: MessageFlags.Ephemeral,
    });
  },
};

export default command;
