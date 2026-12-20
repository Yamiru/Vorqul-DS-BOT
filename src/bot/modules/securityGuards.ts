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
  GuildMember,
  PartialGuildMember,
  TextChannel,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ButtonInteraction,
  PermissionFlagsBits,
  MessageFlags,
} from 'discord.js';
import { getDatabase } from '../../utils/database.js';
import { logger } from '../../utils/logger.js';
import { canActOn } from '../../utils/moderation.js';

export async function recordLeavingPunishments(member: GuildMember | PartialGuildMember): Promise<void> {
  if (!member.guild || member.user?.bot) return;
  try {
    const until = member.communicationDisabledUntilTimestamp;
    if (until && until > Date.now() + 5000) {
      await getDatabase().upsert(
        'punishment_evasions',
        {
          guild_id: member.guild.id,
          user_id: member.id,
          kind: 'timeout',
          expires_at: new Date(until).toISOString(),
          reason: 'Left server while timed out',
        },
        ['guild_id', 'user_id', 'kind']
      );
    }
  } catch (error) {
    logger.debug('securityGuards: recordLeavingPunishments failed', error);
  }
}

export async function applyJoinGuards(member: GuildMember): Promise<void> {
  if (!member.guild || member.user.bot) return;
  const db = getDatabase();
  const guildId = member.guild.id;

  // 1. Anti-Evasion: re-apply active timeout if user left to dodge it
  try {
    const evasion = await db.findOne<{ expires_at?: string }>('punishment_evasions', {
      guild_id: guildId,
      user_id: member.id,
      kind: 'timeout',
    });
    if (evasion?.expires_at) {
      const remaining = new Date(evasion.expires_at).getTime() - Date.now();
      if (remaining > 5000 && member.moderatable) {
        await member.timeout(Math.min(remaining, 28 * 86_400_000), 'Re-applied timeout (anti-evasion)').catch(() => {});
      }
      await db.delete('punishment_evasions', { guild_id: guildId, user_id: member.id, kind: 'timeout' });
    }
  } catch (error) {
    logger.debug('securityGuards: anti-evasion failed', error);
  }

  // 2. Join Risk Guard: flag suspiciously new or avatarless accounts
  try {
    const cfg = await db.findOne<{
      enabled?: boolean | number;
      log_channel_id?: string;
      min_age_days?: number;
      require_avatar?: boolean | number;
    }>('join_guard_configs', { guild_id: guildId });

    if (!cfg || !cfg.enabled || !cfg.log_channel_id) return;

    const minAgeDays = Number(cfg.min_age_days) || 7;
    const ageDays = (Date.now() - member.user.createdTimestamp) / 86_400_000;
    const flags: string[] = [];

    if (ageDays < minAgeDays) {
      flags.push(`Account age: **${ageDays.toFixed(1)}d** (< ${minAgeDays}d)`);
    }
    if (cfg.require_avatar && !member.user.avatar) {
      flags.push('Default Discord avatar');
    }

    if (flags.length === 0) return;

    const logChannel = member.guild.channels.cache.get(cfg.log_channel_id) as TextChannel | undefined;
    if (!logChannel || !('send' in logChannel)) return;

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId(`jg_kick_${member.id}`).setLabel('Kick').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`jg_ban_${member.id}`).setLabel('Ban').setStyle(ButtonStyle.Danger)
    );

    await logChannel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(0xf59e0b)
          .setTitle('🛡️ Join Risk Alert')
          .setThumbnail(member.user.displayAvatarURL())
          .setDescription(`<@${member.id}> (\`${member.user.username}\`) triggered Join Guard:\n• ${flags.join('\n• ')}`)
          .setTimestamp(),
      ],
      components: [row],
    });
  } catch (error) {
    logger.debug('securityGuards: join guard failed', error);
  }
}

export async function handleJoinGuardButton(interaction: ButtonInteraction): Promise<void> {
  if (!interaction.guild) return;
  const isBan = interaction.customId.startsWith('jg_ban_');
  const targetId = interaction.customId.slice(isBan ? 'jg_ban_'.length : 'jg_kick_'.length);
  const reqPerm = isBan ? PermissionFlagsBits.BanMembers : PermissionFlagsBits.KickMembers;

  if (!interaction.memberPermissions?.has(reqPerm)) {
    await interaction.reply({ content: '❌ You lack permission for this action.', flags: MessageFlags.Ephemeral });
    return;
  }

  const target = await interaction.guild.members.fetch(targetId).catch(() => null);
  if (!target) {
    await interaction.reply({ content: 'ℹ️ User is no longer on the server.', flags: MessageFlags.Ephemeral });
    return;
  }

  // The alert stays clickable for as long as the message exists: the member may have been promoted since.
  if (!canActOn(interaction.member as GuildMember, target, interaction.guild.ownerId)) {
    await interaction.reply({ content: '❌ You cannot act on a member with an equal or higher role.', flags: MessageFlags.Ephemeral });
    return;
  }

  try {
    if (isBan) {
      await target.ban({ reason: `Join Guard action by ${interaction.user.username}` });
    } else {
      await target.kick(`Join Guard action by ${interaction.user.username}`);
    }
  } catch (error) {
    logger.warn(`securityGuards: join guard action failed: ${(error as Error)?.message || error}`);
    await interaction.reply({ content: '❌ I could not do that. Check my permissions and role position.', flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.update({
    embeds: [
      new EmbedBuilder()
        .setColor(isBan ? 0xef4444 : 0x64748b)
        .setTitle(isBan ? '🔨 User Banned' : '👢 User Kicked')
        .setDescription(`<@${targetId}> was ${isBan ? 'banned' : 'kicked'} by <@${interaction.user.id}>.`),
    ],
    components: [],
  });
}
