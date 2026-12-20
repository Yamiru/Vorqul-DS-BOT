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
  EmbedBuilder,
} from 'discord.js';
import { getDatabase } from '../../../utils/database.js';
import type { Command } from '../../types.js';

function parseTags(raw: unknown): Record<string, string> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return { ...(raw as Record<string, string>) };
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('forum')
    .setDescription('Configure forum auto-tagging and stale thread auto-closing')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addSubcommand((sub) =>
      sub
        .setName('autotag')
        .setDescription('Map a title keyword to a forum tag')
        .addChannelOption((opt) =>
          opt.setName('forum').setDescription('Forum channel').addChannelTypes(ChannelType.GuildForum).setRequired(true)
        )
        .addStringOption((opt) => opt.setName('keyword').setDescription('Keyword in post title').setMaxLength(100).setRequired(true))
        .addStringOption((opt) => opt.setName('tag').setDescription('Forum tag name to apply').setMaxLength(50).setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('autoclose')
        .setDescription('Auto-archive inactive forum posts after N days (0 = off)')
        .addChannelOption((opt) =>
          opt.setName('forum').setDescription('Forum channel').addChannelTypes(ChannelType.GuildForum).setRequired(true)
        )
        .addIntegerOption((opt) =>
          opt.setName('days').setDescription('Days of inactivity (0 to disable)').setMinValue(0).setMaxValue(90).setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('status')
        .setDescription('View forum automation rules')
        .addChannelOption((opt) =>
          opt.setName('forum').setDescription('Forum channel').addChannelTypes(ChannelType.GuildForum).setRequired(true)
        )
    ),

  category: 'admin',
  permissions: [PermissionFlagsBits.ManageChannels],
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const sub = interaction.options.getSubcommand();
    const forum = interaction.options.getChannel('forum', true);
    const db = getDatabase();

    const existing = await db.findOne<any>('forum_rules', { guild_id: guildId, channel_id: forum.id });

    if (sub === 'autotag') {
      const keyword = interaction.options.getString('keyword', true).trim().toLowerCase();
      const tag = interaction.options.getString('tag', true).trim();
      const tags = parseTags(existing?.auto_tags);
      if (!(keyword in tags) && Object.keys(tags).length >= 25) {
        await interaction.reply({ content: '❌ A forum can have at most 25 auto-tag rules.', flags: MessageFlags.Ephemeral });
        return;
      }
      tags[keyword] = tag;

      await db.upsert(
        'forum_rules',
        { guild_id: guildId, channel_id: forum.id, auto_tags: tags, stale_days: existing?.stale_days ?? 0 },
        ['guild_id', 'channel_id']
      );

      await interaction.reply({
        content: `🏷️ Forum <#${forum.id}>: posts containing **${keyword}** will auto-tag **${tag}**.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'autoclose') {
      const days = interaction.options.getInteger('days', true);
      await db.upsert(
        'forum_rules',
        { guild_id: guildId, channel_id: forum.id, auto_tags: parseTags(existing?.auto_tags), stale_days: days },
        ['guild_id', 'channel_id']
      );
      await interaction.reply({
        content: days > 0
          ? `🔒 Forum <#${forum.id}>: inactive posts will auto-archive after **${days} days**.`
          : `✅ Disabled auto-archiving for <#${forum.id}>.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const tags = parseTags(existing?.auto_tags);
    const tagList = Object.entries(tags).map(([k, v]) => `• \`${k}\` → **${v}**`).join('\n') || 'None';
    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle(`Forum Rules — #${forum.name}`)
          .addFields(
            { name: 'Auto-Archive', value: existing?.stale_days > 0 ? `${existing.stale_days} days` : 'Disabled', inline: true },
            { name: 'Auto-Tags', value: tagList.slice(0, 1024), inline: false }
          ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  },
};

export default command;
