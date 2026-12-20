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

import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, MessageFlags } from 'discord.js';
import { getDatabase } from '../../../utils/database.js';
import type { Command } from '../../types.js';

function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function formatNowInZone(tz: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: 'short',
    hour12: false,
  }).format(new Date());
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('timezone')
    .setDescription('Set or check member timezones and generate Discord timestamps')
    .addSubcommand((sub) =>
      sub
        .setName('set')
        .setDescription('Set your IANA timezone (e.g. Europe/Bratislava, America/New_York)')
        .addStringOption((opt) =>
          opt.setName('zone').setDescription('IANA timezone name').setMaxLength(64).setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('check')
        .setDescription('Check the current local time of a member')
        .addUserOption((opt) => opt.setName('user').setDescription('Member to check').setRequired(false))
    )
    .addSubcommand((sub) =>
      sub
        .setName('timestamp')
        .setDescription('Convert a date/time (YYYY-MM-DD HH:MM) into a Discord timestamp')
        .addStringOption((opt) =>
          opt.setName('datetime').setDescription('Date/time (e.g. 2026-12-24 18:00)').setMaxLength(40).setRequired(true)
        )
    ),

  category: 'utility',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const sub = interaction.options.getSubcommand();
    const db = getDatabase();

    if (sub === 'set') {
      const zone = interaction.options.getString('zone', true).trim();
      if (!isValidTimeZone(zone)) {
        await interaction.reply({
          content: '❌ Invalid timezone. Use an IANA name like `Europe/Bratislava`, `Europe/Prague`, `UTC`, or `America/New_York`.',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await db.upsert('user_timezones', { guild_id: guildId, user_id: interaction.user.id, timezone: zone }, ['guild_id', 'user_id']);
      await interaction.reply({
        content: `🕒 Timezone set to **${zone}** (local time: **${formatNowInZone(zone)}**).`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'check') {
      const target = interaction.options.getUser('user') || interaction.user;
      const row = await db.findOne<{ timezone: string }>('user_timezones', { guild_id: guildId, user_id: target.id });
      if (!row?.timezone || !isValidTimeZone(row.timezone)) {
        await interaction.reply({
          content: `🕒 <@${target.id}> has not set a timezone yet (\`/timezone set\`).`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x5865f2)
            .setTitle('🕒 Local Time')
            .setDescription(`<@${target.id}> (**${row.timezone}**)\nCurrent time: **${formatNowInZone(row.timezone)}**`),
        ],
      });
      return;
    }

    // timestamp
    const raw = interaction.options.getString('datetime', true).trim();
    const iso = raw.includes('T') ? raw : raw.replace(' ', 'T');
    // Without an explicit offset Date.parse would use the bot host's timezone; use UTC so the result does not depend on the host.
    const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(iso);
    const parsed = Date.parse(hasZone ? iso : `${iso}Z`);
    if (!Number.isFinite(parsed)) {
      await interaction.reply({
        content: '❌ Could not parse date/time. Try `2026-12-24 18:00` or ISO format `2026-12-24T18:00Z`.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const unix = Math.floor(parsed / 1000);
    await interaction.reply({
      content: `Copyable: \`<t:${unix}:F>\` → <t:${unix}:F> (<t:${unix}:R>)${hasZone ? '' : '\n_No offset given, so the time was read as UTC._'}`,
      flags: MessageFlags.Ephemeral,
    });
  },
};

export default command;
