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
  TextChannel
} from 'discord.js';
import { EmbedHelper } from '../../../utils/embedHelper.js';
import { GuildSettings } from '../../../utils/models.js';
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('lockdown')
    .setDescription('Lock or unlock every text channel on the server at once')
    .addStringOption(option =>
      option
        .setName('action')
        .setDescription('Lock all channels or lift the lockdown')
        .setRequired(true)
        .addChoices(
          { name: 'Lock all', value: 'lock' },
          { name: 'Unlock all', value: 'unlock' }
        )
    )
    .addStringOption(option =>
      option.setName('reason').setDescription('Reason for the lockdown').setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  category: 'moderation',
  guildOnly: true,
  permissions: [PermissionFlagsBits.ManageGuild],
  botPermissions: [PermissionFlagsBits.ManageChannels],

  execute: async (interaction: ChatInputCommandInteraction) => {
    await interaction.deferReply();

    const lock = interaction.options.getString('action', true) === 'lock';
    const reason = interaction.options.getString('reason') || 'No reason provided';
    const everyone = interaction.guild!.roles.everyone;

    const channels = interaction.guild!.channels.cache.filter(
      c => c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement
    );

    // Remember what @everyone could do before the lockdown, so unlocking does not open channels that were read-only on purpose.
    const guildId = interaction.guildId!;
    const stored: any = await GuildSettings.findOne({ guildId });
    const saved: Record<string, boolean | null> = { ...((stored as any)?.lockdown_state || {}) };
    if (lock) {
      for (const ch of channels.values()) {
        if (ch.id in saved) continue; // already locked earlier: keep the original state
        const current = (ch as TextChannel).permissionOverwrites.cache.get(everyone.id);
        saved[ch.id] = current?.deny.has('SendMessages') ? false : current?.allow.has('SendMessages') ? true : null;
      }
      await GuildSettings.findOneAndUpdate({ guildId }, { $set: { lockdown_state: saved } }, { upsert: true });
    }

    let done = 0;
    let failed = 0;
    for (const ch of channels.values()) {
      try {
        await (ch as TextChannel).permissionOverwrites.edit(
          everyone,
          { SendMessages: lock ? false : (saved[ch.id] ?? null) },
          { reason }
        );
        done++;
      } catch {
        failed++;
      }
    }

    if (!lock && failed === 0) {
      await GuildSettings.findOneAndUpdate({ guildId }, { $set: { lockdown_state: {} } }, { upsert: true });
    }

    await interaction.editReply({
      embeds: [
        EmbedHelper.warning(
          lock ? '🔒 Server lockdown enabled' : '🔓 Server lockdown lifted',
          `Updated **${done}** channel(s)${failed ? `, ${failed} failed (missing permissions)` : ''}.\n**Reason:** ${reason}`
        )
      ]
    });
  }
};

export default command;
