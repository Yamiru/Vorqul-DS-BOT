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
  MessageFlags
} from 'discord.js';
import { EmbedHelper } from '../../../utils/embedHelper.js';
import { GuildSettings } from '../../../utils/models.js';
import type { Command } from '../../types.js';

const ACTIONS = [
  { name: 'Channel deletion', value: 'channelDelete' },
  { name: 'Channel creation', value: 'channelCreate' },
  { name: 'Role deletion', value: 'roleDelete' },
  { name: 'Role creation', value: 'roleCreate' },
  { name: 'Banning members', value: 'ban' },
  { name: 'Kicking members', value: 'kick' },
  { name: 'Webhook creation', value: 'webhookCreate' },
  { name: 'Emoji deletion', value: 'emojiDelete' },
  { name: 'Mass role grants', value: 'memberRoleUpdate' }
];

async function loadConfig(guildId: string): Promise<any> {
  const settings = await GuildSettings.findOne({ guildId });
  return (settings as any)?.antinuke || {};
}

async function saveConfig(guildId: string, config: any): Promise<void> {
  await GuildSettings.findOneAndUpdate(
    { guildId },
    { $set: { antinuke: config } },
    { upsert: true }
  );
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('antinuke')
    .setDescription('Protect the server against mass destruction')
    .addSubcommand(sub => sub.setName('status').setDescription('Show the current settings'))
    .addSubcommand(sub => sub.setName('enable').setDescription('Zapni Anti-Nuke'))
    .addSubcommand(sub => sub.setName('disable').setDescription('Vypni Anti-Nuke'))
    .addSubcommand(sub =>
      sub.setName('punishment').setDescription('What happens to the attacker')
        .addStringOption(opt => opt.setName('type').setDescription('Action to take').setRequired(true)
          .addChoices(
            { name: 'Remove roles (mildest)', value: 'removeRoles' },
            { name: 'Kick from the server', value: 'kick' },
            { name: 'Ban', value: 'ban' }
          )))
    .addSubcommand(sub =>
      sub.setName('logchannel').setDescription('Where actions are reported')
        .addChannelOption(opt => opt.setName('channel').setDescription('Text channel')
          .addChannelTypes(ChannelType.GuildText).setRequired(true)))
    .addSubcommand(sub =>
      sub.setName('limit').setDescription('Set the limit for one action')
        .addStringOption(opt => opt.setName('action').setDescription('Watched action').setRequired(true)
          .addChoices(...ACTIONS))
        .addIntegerOption(opt => opt.setName('max').setDescription('How many actions are still allowed')
          .setMinValue(1).setMaxValue(50).setRequired(true))
        .addIntegerOption(opt => opt.setName('window').setDescription('Within how many seconds')
          .setMinValue(5).setMaxValue(600).setRequired(true)))
    .addSubcommand(sub =>
      sub.setName('toggle').setDescription('Zapni alebo vypni sledovanie akcie')
        .addStringOption(opt => opt.setName('action').setDescription('Watched action').setRequired(true)
          .addChoices(...ACTIONS)))
    .addSubcommand(sub =>
      sub.setName('whitelist').setDescription('Add or remove a trusted account or role')
        .addStringOption(opt => opt.setName('operation').setDescription('What to do').setRequired(true)
          .addChoices({ name: 'Add', value: 'add' }, { name: 'Remove', value: 'remove' }))
        .addUserOption(opt => opt.setName('user').setDescription('Trusted user'))
        .addRoleOption(opt => opt.setName('role').setDescription('Trusted role')))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  category: 'admin',
  guildOnly: true,
  permissions: [PermissionFlagsBits.Administrator],

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const sub = interaction.options.getSubcommand();
    const config = await loadConfig(guildId);

    if (sub === 'status') {
      const limits = config.limits || {};
      const rows = ACTIONS.map(a => {
        const l = limits[a.value] || {};
        const on = l.enabled === false ? '⚪' : '🟢';
        return `${on} ${a.name} - ${l.max ?? '-'} / ${l.windowSeconds ?? '-'}s`;
      }).join('\n');

      const users = (config.whitelistUsers || []).map((id: string) => `<@${id}>`).join(', ') || 'none';
      const roles = (config.whitelistRoles || []).map((id: string) => `<@&${id}>`).join(', ') || 'none';

      await interaction.reply({
        embeds: [EmbedHelper.info('🛡️ Anti-Nuke',
          `**Status:** ${config.enabled ? 'on' : 'off'}\n` +
          `**Punishment:** ${config.punishment || 'removeRoles'}\n` +
          `**Log channel:** ${config.logChannel ? `<#${config.logChannel}>` : 'not set'}\n\n` +
          `**Limits:**\n${rows}\n\n` +
          `**Trusted users:** ${users}\n**Trusted roles:** ${roles}`
        )],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (sub === 'enable' || sub === 'disable') {
      config.enabled = sub === 'enable';
      await saveConfig(guildId, config);

      const warning = config.enabled && !config.logChannel
        ? '\n\nSet a log channel with `/antinuke logchannel` so you see what it does.'
        : '';

      await interaction.reply({
        embeds: [EmbedHelper.success('Saved',
          `Anti-Nuke is **${config.enabled ? 'on' : 'off'}**.${warning}`)],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (sub === 'punishment') {
      config.punishment = interaction.options.getString('type', true);
      await saveConfig(guildId, config);
      await interaction.reply({
        embeds: [EmbedHelper.success('Saved', `Punishment set to **${config.punishment}**.`)],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (sub === 'logchannel') {
      const channel = interaction.options.getChannel('channel', true);
      config.logChannel = channel.id;
      await saveConfig(guildId, config);
      await interaction.reply({
        embeds: [EmbedHelper.success('Saved', `Actions will be reported in <#${channel.id}>.`)],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (sub === 'limit') {
      const action = interaction.options.getString('action', true);
      const max = interaction.options.getInteger('max', true);
      const window = interaction.options.getInteger('window', true);

      config.limits = config.limits || {};
      config.limits[action] = { ...(config.limits[action] || {}), enabled: true, max, windowSeconds: window };
      await saveConfig(guildId, config);

      const label = ACTIONS.find(a => a.value === action)?.name || action;
      await interaction.reply({
        embeds: [EmbedHelper.success('Saved',
          `**${label}** - acts after **${max}** actions within **${window}s**.`)],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (sub === 'toggle') {
      const action = interaction.options.getString('action', true);
      config.limits = config.limits || {};
      const current = config.limits[action] || {};
      const next = current.enabled === false;
      config.limits[action] = { ...current, enabled: next };
      await saveConfig(guildId, config);

      const label = ACTIONS.find(a => a.value === action)?.name || action;
      await interaction.reply({
        embeds: [EmbedHelper.success('Saved',
          `Watching **${label}** is ${next ? 'on' : 'off'}.`)],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const operation = interaction.options.getString('operation', true);
    const user = interaction.options.getUser('user');
    const role = interaction.options.getRole('role');

    if (!user && !role) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Missing target', 'Give a user or a role.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (role && operation === 'add' && role.id === guildId) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Not allowed', 'Trusting @everyone would switch Anti-Nuke off for every member.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    config.whitelistUsers = config.whitelistUsers || [];
    config.whitelistRoles = config.whitelistRoles || [];
    const changes: string[] = [];

    if (user) {
      const list: string[] = config.whitelistUsers;
      const index = list.indexOf(user.id);
      if (operation === 'add' && index === -1) { list.push(user.id); changes.push(`added <@${user.id}>`); }
      if (operation === 'remove' && index !== -1) { list.splice(index, 1); changes.push(`removed <@${user.id}>`); }
    }

    if (role) {
      const list: string[] = config.whitelistRoles;
      const index = list.indexOf(role.id);
      if (operation === 'add' && index === -1) { list.push(role.id); changes.push(`added <@&${role.id}>`); }
      if (operation === 'remove' && index !== -1) { list.splice(index, 1); changes.push(`removed <@&${role.id}>`); }
    }

    await saveConfig(guildId, config);
    await interaction.reply({
      embeds: [EmbedHelper.success('Saved',
        changes.length > 0 ? changes.join('\n') : 'Nothing changed, it was already that way.')],
      flags: MessageFlags.Ephemeral
    });
  }
};

export default command;
