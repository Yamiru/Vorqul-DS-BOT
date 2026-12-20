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
  ColorResolvable
} from 'discord.js';
import config from '../../../../config/config.json' with { type: 'json' };
import type { Command } from '../../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('membercount')
    .setDescription('Show the server member count'),

  category: 'utility',

  cooldown: 5,
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guild = interaction.guild!;
    await interaction.deferReply();

    // A full member fetch on a huge server is slow and rate-limited: use the cache there.
    const members = guild.memberCount > 5000 ? guild.members.cache : await guild.members.fetch().catch(() => null);

    let humans = 0;
    let bots = 0;

    if (members) {
      members.forEach(m => {
        if (m.user.bot) bots++; else humans++;
      });
    }

    const counted = await interaction.client.guilds.fetch({ guild: guild.id, withCounts: true, force: true }).catch(() => null);
    const online = counted?.approximatePresenceCount ?? null;

    const embed = new EmbedBuilder()
      .setTitle(`📊 Member count - ${guild.name}`)
      .setColor(config.bot.embedColor as ColorResolvable)
      .setThumbnail(guild.iconURL({ size: 256 }))
      .addFields(
        { name: '👥 Total', value: `${guild.memberCount}`, inline: true },
        { name: '🧑 Humans', value: members ? `${humans}` : 'n/a', inline: true },
        { name: '🤖 Bots', value: members ? `${bots}` : 'n/a', inline: true },
        { name: '🟢 Online', value: online !== null ? `~${online}` : 'n/a', inline: true }
      )
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  }
};

export default command;
