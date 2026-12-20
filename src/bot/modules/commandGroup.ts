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

import { ApplicationCommandOptionType, AutocompleteInteraction, ChatInputCommandInteraction, Collection, MessageFlags } from 'discord.js';
import type { Command } from '../types.js';
import { isCommandAllowedInChannel } from '../../utils/channelScope.js';
import { GuildSettings } from '../../utils/models.js';
import { EmbedHelper } from '../../utils/embedHelper.js';
import { i18n } from '../../utils/i18n.js';
import { reportError } from '../../utils/errorReporter.js';
import { isEnvOwner } from '../../shared/ownerCheck.js';

export type CommandGroupChild = Command | { command: Command; as: string };

export interface CommandGroupOptions {
  name: string;
  description: string;
  category: string;
  children: CommandGroupChild[];
}

function unwrap(child: CommandGroupChild): { command: Command; as?: string } {
  return 'command' in child ? { command: child.command, as: child.as } : { command: child };
}

const aliasMap = new Map<string, { group: string; path: string[] }>();

export function registerGroupAlias(child: string, group: string, path: string[]): void {
  aliasMap.set(child.toLowerCase(), { group, path });
}

export function resolveGroupedCommand(name: string): { group: string; path: string[] } | undefined {
  return aliasMap.get(name.toLowerCase());
}

export function groupedCommandNames(): string[] {
  return [...aliasMap.keys()];
}

export function buildCommandGroup(options: CommandGroupOptions): Command {
  const { name, description, category, children } = options;

  const byKey = new Map<string, { command: Command; original: string }>();
  const jsonOptions: any[] = [];

  for (const entry of children) {
    const { command: child, as } = unwrap(entry);
    const json: any = child.data.toJSON();
    const originalName = json.name;
    const childName = as || originalName;
    const childOptions: any[] = json.options || [];

    const hasSubcommands = childOptions.some(
      (o) =>
        o.type === ApplicationCommandOptionType.Subcommand ||
        o.type === ApplicationCommandOptionType.SubcommandGroup
    );

    if (hasSubcommands) {
      const nested = childOptions.filter(
        (o) => o.type === ApplicationCommandOptionType.SubcommandGroup
      );
      if (nested.length > 0) {
        throw new Error(
          `Command ${originalName} has its own subcommand groups and cannot be nested under /${name}.`
        );
      }

      jsonOptions.push({
        type: ApplicationCommandOptionType.SubcommandGroup,
        name: childName,
        description: json.description,
        options: childOptions,
      });
    } else {
      jsonOptions.push({
        type: ApplicationCommandOptionType.Subcommand,
        name: childName,
        description: json.description,
        options: childOptions,
      });
    }

    if (byKey.has(childName)) {
      throw new Error(`/${name} has two subcommands named ${childName}.`);
    }

    byKey.set(childName, { command: child, original: originalName });
    registerGroupAlias(originalName, name, [childName]);
  }

  if (jsonOptions.length > 25) {
    throw new Error(`/${name} has ${jsonOptions.length} subcommands, Discord allows at most 25.`);
  }

  const payload = {
    name,
    description,
    options: jsonOptions,
  };

  const data = {
    name,
    description,
    options: jsonOptions,
    toJSON: () => payload,
  };

  return {
    data: data as unknown as Command['data'],
    category,
    guildOnly: children.every((entry) => unwrap(entry).command.guildOnly),
    // Without this the autocomplete of every grouped child (/crypto price, nft, stock) never ran.
    autocomplete: async (interaction: AutocompleteInteraction) => {
      const key = interaction.options.getSubcommandGroup(false) || interaction.options.getSubcommand();
      const child = byKey.get(key)?.command;
      if (!child?.autocomplete) return;
      const blocked =
        (child.guildOnly && !interaction.guild) ||
        (child.permissions && (!interaction.guild || !interaction.memberPermissions?.has(child.permissions)));
      if (blocked) {
        await interaction.respond([]).catch(() => {});
        return;
      }
      await child.autocomplete(interaction);
    },
    execute: async (interaction: ChatInputCommandInteraction) => {
      const groupName = interaction.options.getSubcommandGroup(false);
      const key = groupName || interaction.options.getSubcommand();
      const entry = byKey.get(key);

      if (!entry) {
        await interaction.reply({
          embeds: [EmbedHelper.error('Error', `Subcommand \`${key}\` does not exist.`)],
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      const { command: child, original } = entry;
      const guildId = interaction.guildId || undefined;

      if (child.guildOnly && !interaction.guild) {
        await interaction.reply({
          embeds: [EmbedHelper.error('Error', i18n.t('common.guildOnly', guildId))],
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      if (child.ownerOnly && !isEnvOwner(interaction.user.id)) {
        await interaction.reply({
          embeds: [EmbedHelper.error('Error', i18n.t('common.ownerOnly', guildId))],
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      if (child.permissions && !interaction.guild) {
        await interaction.reply({
          embeds: [EmbedHelper.error('Error', i18n.t('common.guildOnly', guildId))],
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      if (child.permissions && interaction.guild) {
        if (!interaction.memberPermissions?.has(child.permissions)) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', i18n.t('common.noPermission', guildId))],
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
      }

      if (child.botPermissions && interaction.guild) {
        if (!interaction.appPermissions?.has(child.botPermissions)) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', i18n.t('common.botNoPermission', guildId))],
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
      }

      if (child.cooldown) {
        const cooldownKey = original;
        const userKey = `${interaction.guildId ?? 'dm'}:${interaction.user.id}`;
        if (!interaction.client.cooldowns.has(cooldownKey)) {
          interaction.client.cooldowns.set(cooldownKey, new Collection());
        }

        const now = Date.now();
        const timestamps = interaction.client.cooldowns.get(cooldownKey)!;
        const cooldownAmount = child.cooldown * 1000;

        if (timestamps.has(userKey)) {
          const expirationTime = timestamps.get(userKey)! + cooldownAmount;

          if (now < expirationTime) {
            const timeLeft = ((expirationTime - now) / 1000).toFixed(1);
            await interaction.reply({
              embeds: [EmbedHelper.warning('Cooldown', i18n.t('common.cooldown', guildId, { time: `${timeLeft}s` }))],
              flags: MessageFlags.Ephemeral,
            });
            return;
          }
        }

        timestamps.set(userKey, now);
        setTimeout(() => timestamps.delete(userKey), cooldownAmount);
      }

      if (interaction.guild && interaction.channel) {
        try {
          const settings = await GuildSettings.findOne({ guildId: interaction.guild.id });
          const channel: any = interaction.channel;

          const allowed = isCommandAllowedInChannel(settings, original, child.category, {
            channelId: channel.id,
            parentIds: [channel.parentId, channel.parent?.parentId],
          });
          if (!allowed) {
            await interaction.reply({
              embeds: [EmbedHelper.error('Wrong channel', i18n.t('common.wrongChannel', guildId))],
              flags: MessageFlags.Ephemeral,
            });
            return;
          }
        } catch (error) {
          // Fail closed, like interactionCreate: unreadable scope rules must not let a restricted command run.
          reportError('commandGroup:scopeCheck', error, { group: name, child: original });
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'Could not check the channel settings for this command. Try again in a moment.')],
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
      }

      await child.execute(interaction);
    },
  };
}
