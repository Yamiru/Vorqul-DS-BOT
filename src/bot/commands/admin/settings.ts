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
  ChannelType,
  MessageFlags
} from 'discord.js';
import { GuildSettings } from '../../../utils/models.js';
import { applyNickname, validateNickname } from '../../modules/botIdentity.js';
import { invalidateGuildCache } from '../../../utils/guildCache.js';
import { languageChoices } from '../../../shared/languages.js';
import { isModuleEnabled, KEY_TO_COLUMN } from '../../../shared/settingsSchema.js';
import { MODULES, LINKED_CONFIG } from '../../../shared/moduleRegistry.js';
import { ensureControlPanel } from '../../modules/tempChannelControl.js';

function withSwitch(settings: any, key: string, enabled: boolean): Record<string, any> {
  const current = settings.modules?.[key];
  const value = current && typeof current === 'object' ? { ...current, enabled } : enabled;
  return { ...settings.modules, [key]: value };
}

function saveSection(guildId: string, settings: any, key: string, columns: Record<string, any>) {
  return GuildSettings.updateOne(
    { guildId },
    { $set: { ...columns, modules: withSwitch(settings, key, true) } },
    { upsert: true }
  );
}

const given = (values: Record<string, any>) =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value !== null && value !== undefined));

export default {
  data: new SlashCommandBuilder()
    .setName('settings')
    .setDescription('Server settings')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand(sub =>
      sub.setName('view')
        .setDescription('Show all settings')
    )
    .addSubcommand(sub =>
      sub.setName('module')
        .setDescription('Zapni/vypni modul')
        .addStringOption(opt =>
          opt.setName('module')
            .setDescription('Module name')
            .setRequired(true)
            .addChoices(
              { name: 'Leveling (XP)', value: 'leveling' },
              { name: 'Economy (Coins)', value: 'economy' },
              { name: 'Moderation', value: 'moderation' },
              { name: 'Tickets', value: 'tickets' },
              { name: 'Suggestions', value: 'suggestions' },
              { name: 'Verification', value: 'verification' },
              { name: 'Welcome', value: 'welcome' },
              { name: 'Goodbye', value: 'goodbye' },
              { name: 'Logs', value: 'logs' },
              { name: 'Starboard', value: 'starboard' },
              { name: 'Anti-Raid', value: 'antiRaid' },
              { name: 'AutoMod', value: 'automod' },
              { name: 'Temp Channels', value: 'tempChannels' },
              { name: 'Invites Tracking', value: 'invites' },
              { name: 'Message Stats', value: 'messageStats' },
              { name: 'Voice Stats', value: 'voiceStats' },
              { name: 'Giveaways', value: 'giveaways' },
              { name: 'Fun/Games', value: 'games' },
              { name: 'Social Feeds', value: 'feeds' }
            )
        )
        .addBooleanOption(opt =>
          opt.setName('enabled')
            .setDescription('Enable/Disable')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('welcome')
        .setDescription('Configure welcome messages')
        .addChannelOption(opt =>
          opt.setName('channel')
            .setDescription('Channel for welcome messages')
            .addChannelTypes(ChannelType.GuildText)
        )
        .addStringOption(opt =>
          opt.setName('message')
            .setDescription('Welcome message ({user}, {server}, {memberCount})')
        )
    )
    .addSubcommand(sub =>
      sub.setName('goodbye')
        .setDescription('Configure goodbye messages')
        .addChannelOption(opt =>
          opt.setName('channel')
            .setDescription('Channel for goodbye messages')
            .addChannelTypes(ChannelType.GuildText)
        )
        .addStringOption(opt =>
          opt.setName('message')
            .setDescription('Goodbye message ({user}, {server})')
        )
    )
    .addSubcommand(sub =>
      sub.setName('leveling')
        .setDescription('Leveling settings')
        .addIntegerOption(opt =>
          opt.setName('xp')
            .setDescription('XP per message')
            .setMinValue(1)
            .setMaxValue(100)
        )
        .addIntegerOption(opt =>
          opt.setName('cooldown')
            .setDescription('Cooldown in seconds')
            .setMinValue(0)
            .setMaxValue(300)
        )
        .addChannelOption(opt =>
          opt.setName('announce')
            .setDescription('Channel for level-up announcements')
            .addChannelTypes(ChannelType.GuildText)
        )
    )
    .addSubcommand(sub =>
      sub.setName('economy')
        .setDescription('Economy settings')
        .addStringOption(opt =>
          opt.setName('currency')
            .setDescription('Currency name')
        )
        .addStringOption(opt =>
          opt.setName('emoji')
            .setDescription('Emoji meny')
        )
        .addIntegerOption(opt =>
          opt.setName('daily')
            .setDescription('Daily odmena')
            .setMinValue(1)
            .setMaxValue(1_000_000)
        )
    )
    .addSubcommand(sub =>
      sub.setName('starboard')
        .setDescription('Starboard settings')
        .addChannelOption(opt =>
          opt.setName('channel')
            .setDescription('Starboard channel')
            .addChannelTypes(ChannelType.GuildText)
        )
        .addIntegerOption(opt =>
          opt.setName('threshold')
            .setDescription('Number of stars required')
            .setMinValue(1)
            .setMaxValue(50)
        )
        .addStringOption(opt =>
          opt.setName('emoji')
            .setDescription('Emoji for the starboard')
        )
    )
    .addSubcommand(sub =>
      sub.setName('tempchannels')
        .setDescription('Configure temp channels')
        .addChannelOption(opt =>
          opt.setName('trigger')
            .setDescription('Voice channel for creation')
            .addChannelTypes(ChannelType.GuildVoice)
        )
        .addChannelOption(opt =>
          opt.setName('category')
            .setDescription('Category for temp channels')
            .addChannelTypes(ChannelType.GuildCategory)
        )
        .addStringOption(opt =>
          opt.setName('name')
            .setDescription('Default name ({user})')
        )
        .addChannelOption(opt =>
          opt.setName('control')
            .setDescription('Text channel where players lock, limit and password their channel')
            .addChannelTypes(ChannelType.GuildText)
        )
    )
    .addSubcommand(sub =>
      sub.setName('prefix')
        .setDescription('Change the bot prefix')
        .addStringOption(opt =>
          opt.setName('prefix')
            .setDescription('New prefix')
            .setRequired(true)
            .setMaxLength(5)
        )
    )
    .addSubcommand(sub =>
      sub.setName('language')
        .setDescription('Change the bot language')
        .addStringOption(opt =>
          opt.setName('lang')
            .setDescription('Jazyk')
            .setRequired(true)
            .addChoices(...languageChoices())
        )
    )
    .addSubcommand(sub =>
      sub.setName('nickname')
        .setDescription('Meno bota na tomto serveri')
        .addStringOption(opt =>
          opt.setName('name')
            .setDescription('New name, or "reset" to go back to the global one')
            .setRequired(true)
            .setMaxLength(32)
        )
    ),

  permissions: [PermissionFlagsBits.ManageGuild],

  guildOnly: true,

  async execute(interaction: ChatInputCommandInteraction) {
    const subcommand = interaction.options.getSubcommand();

    const settings = await GuildSettings.findOne({ guildId: interaction.guildId }) || {};

    if (subcommand === 'view') {
      const modules = settings.modules || {};

      const state = MODULES.map(m => ({
        text: `${m.emoji} ${m.key}`,
        on: isModuleEnabled({ modules }, m.key, m.defaultEnabled)
      }));

      const enabled = state.filter(m => m.on).map(m => m.text).join(', ').slice(0, 1024) || 'None';
      const disabled = state.filter(m => !m.on).map(m => m.text).join(', ').slice(0, 1024) || 'None';

      const embed = new EmbedBuilder()
        .setTitle('⚙️ Server settings')
        .addFields(
          { name: 'Prefix', value: `\`${settings.prefix || '!'}\``, inline: true },
          { name: 'Jazyk', value: settings.language || 'en', inline: true },
          { name: '\u200B', value: '\u200B', inline: true },
          { name: '✅ Enabled modules', value: enabled },
          { name: '❌ Disabled modules', value: disabled }
        )
        .setColor(0x3498DB)
        .setFooter({ text: 'Use /settings module to change' });

      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    else if (subcommand === 'module') {
      const moduleName = interaction.options.getString('module', true);
      const enabled = interaction.options.getBoolean('enabled', true);

      const columns: Record<string, any> = { modules: withSwitch(settings, moduleName, enabled) };
      // The feature's own switch (tickets.enabled, ...) must follow, otherwise the dashboard shows two different states.
      const linked = LINKED_CONFIG[moduleName];
      if (linked && KEY_TO_COLUMN[linked]) columns[KEY_TO_COLUMN[linked]] = { ...(settings as any)[linked], enabled };

      await GuildSettings.updateOne(
        { guildId: interaction.guildId },
        { $set: columns },
        { upsert: true }
      );

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle(`${enabled ? '✅' : '❌'} Module ${moduleName}`)
            .setDescription(`Module is now ${enabled ? 'enabled' : 'disabled'}.`)
            .setColor(enabled ? 0x00FF00 : 0xFF0000)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'welcome') {
      const channel = interaction.options.getChannel('channel');
      const message = interaction.options.getString('message');

      await saveSection(interaction.guildId!, settings, 'welcome', given({
        welcome_channel: channel?.id,
        welcome_message: message
      }));

      const embed = new EmbedBuilder()
        .setTitle('✅ Welcome set')
        .setColor(0x00FF00);

      if (channel) embed.addFields({ name: 'Channel', value: `${channel}`, inline: true });
      if (message) embed.addFields({ name: 'Message', value: message, inline: true });

      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    else if (subcommand === 'goodbye') {
      const channel = interaction.options.getChannel('channel');
      const message = interaction.options.getString('message');

      await saveSection(interaction.guildId!, settings, 'goodbye', given({
        goodbye_channel: channel?.id,
        goodbye_message: message
      }));

      await interaction.reply({
        content: '✅ Goodbye settings saved.',
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'leveling') {
      const xp = interaction.options.getInteger('xp');
      const cooldown = interaction.options.getInteger('cooldown');
      const announce = interaction.options.getChannel('announce');

      await saveSection(interaction.guildId!, settings, 'leveling', {
        leveling: {
          ...settings.leveling,
          enabled: true,
          ...given({ xpMin: xp, xpMax: xp, xpCooldown: cooldown, levelUpChannel: announce?.id })
        }
      });

      await interaction.reply({
        content: '✅ Leveling settings saved.',
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'economy') {
      await saveSection(interaction.guildId!, settings, 'economy', {
        economy: {
          ...settings.economy,
          enabled: true,
          ...given({
            currencyName: interaction.options.getString('currency'),
            currencyEmoji: interaction.options.getString('emoji'),
            dailyAmount: interaction.options.getInteger('daily')
          })
        }
      });

      await interaction.reply({
        content: '✅ Economy settings saved.',
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'starboard') {
      await saveSection(interaction.guildId!, settings, 'starboard', {
        starboard: {
          ...settings.starboard,
          enabled: true,
          ...given({
            channelId: interaction.options.getChannel('channel')?.id,
            threshold: interaction.options.getInteger('threshold'),
            emoji: interaction.options.getString('emoji')
          })
        }
      });

      await interaction.reply({
        content: '✅ Starboard settings saved.',
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'tempchannels') {
      await saveSection(interaction.guildId!, settings, 'tempChannels', {
        temp_channels: {
          ...settings.tempChannels,
          enabled: true,
          ...given({
            hubChannel: interaction.options.getChannel('trigger')?.id,
            category: interaction.options.getChannel('category')?.id,
            nameFormat: interaction.options.getString('name'),
            controlChannel: interaction.options.getChannel('control')?.id
          })
        }
      });

      const control = interaction.options.getChannel('control');
      if (control && interaction.guild) await ensureControlPanel(interaction.guild, control.id);

      await interaction.reply({
        content: '✅ Temp Channels settings saved.',
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'prefix') {
      const prefix = interaction.options.getString('prefix', true).trim();
      if (!prefix || /\s/.test(prefix)) {
        await interaction.reply({ content: '❌ The prefix cannot be empty or contain spaces.', flags: MessageFlags.Ephemeral });
        return;
      }

      await GuildSettings.updateOne(
        { guildId: interaction.guildId },
        { $set: { prefix } },
        { upsert: true }
      );

      await interaction.reply({
        content: `✅ Prefix changed to \`${prefix}\``,
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'nickname') {
      const raw = interaction.options.getString('name', true).trim();
      const clearing = ['reset', 'default', 'none', 'zrusit', 'zrušiť'].includes(raw.toLowerCase());

      if (!clearing) {
        const check = validateNickname(raw);
        if (!check.valid) {
          await interaction.reply({ content: `❌ ${check.error}`, flags: MessageFlags.Ephemeral });
          return;
        }
      }

      const nickname = clearing ? null : raw;

      const result = await applyNickname(interaction.guild!, nickname);
      if (!result.ok) {
        await interaction.reply({ content: `❌ ${result.reason}`, flags: MessageFlags.Ephemeral });
        return;
      }

      await GuildSettings.updateOne(
        { guildId: interaction.guildId },
        { $set: { bot_nickname: nickname || '' } },
        { upsert: true }
      );
      invalidateGuildCache();

      await interaction.reply({
        content: clearing
          ? '✅ The bot uses its global name on this server again.'
          : `✅ The bot is now called **${nickname}** on this server. Other servers are not affected.`,
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'language') {
      const lang = interaction.options.getString('lang', true);

      await GuildSettings.updateOne(
        { guildId: interaction.guildId },
        { $set: { language: lang } },
        { upsert: true }
      );

      await interaction.reply({
        content: `✅ Language changed to ${lang}`,
        flags: MessageFlags.Ephemeral
      });
    }
  }
};
