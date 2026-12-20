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
  GuildMember,
  MessageFlags
} from 'discord.js';
import { EmbedHelper } from '../../../utils/embedHelper.js';
import { canActOn, withLock } from '../../../utils/moderation.js';
import { i18n } from '../../../utils/i18n.js';
import { UserData, ModLog, GuildSettings } from '../../../utils/models.js';
import { activeWarnings } from '../../../shared/support.js';
import { scheduleTempAction } from '../../modules/tempActionScheduler.js';
import type { Command } from '../../types.js';
import { logger } from '../../../utils/logger.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Warn a member')
    .addUserOption(option =>
      option
        .setName('user')
        .setDescription('The user to warn')
        .setRequired(true)
    )
    .addStringOption(option =>
      option
        .setName('reason')
        .setDescription('Reason for the warning')
        .setRequired(true)
    )
    .addIntegerOption(option =>
      option
        .setName('points')
        .setDescription('Severity points (1-5, default 1, decays with warning expiry)')
        .setMinValue(1)
        .setMaxValue(5)
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  category: 'moderation',
  guildOnly: true,
  permissions: [PermissionFlagsBits.ModerateMembers],

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const target = interaction.options.getMember('user') as GuildMember | null;
    const reason = interaction.options.getString('reason', true);
    const points = interaction.options.getInteger('points') ?? 1;

    if (!target) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', i18n.t('common.invalidUser', guildId))],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (target.user.bot) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'Cannot warn bots.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (!canActOn(interaction.member as GuildMember, target, interaction.guild!.ownerId)) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'You cannot warn a member with an equal or higher role.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const userData = await withLock(`warn:${guildId}:${target.id}`, async () => {
      const row = (await UserData.findOne({ odId: target.id, guildId }))
        || (await UserData.create({ odId: target.id, guildId, warnings: [] }));
      const warnings = [...(row.warnings || []), { moderatorId: interaction.user.id, reason, date: new Date(), points }];
      await UserData.findOneAndUpdate({ odId: target.id, guildId }, { $set: { warnings } });
      row.warnings = warnings;
      return row;
    });

    const settings: any = await GuildSettings.findOne({ guildId });
    const counted = activeWarnings<{ date: string | Date; points?: number }>(userData.warnings, settings?.moderation?.warningExpiry, Date.now());
    const totalPoints = counted.reduce((sum, w) => sum + (Number(w.points) || 1), 0);
    await applyWarningActions(interaction, target, counted, settings, guildId);

    // Weighted points fallback escalation if no custom warningActions rule triggered
    if (totalPoints >= 5 && target.moderatable && !target.isCommunicationDisabled()) {
      const dur = totalPoints >= 8 ? 24 * 60 * 60_000 : 60 * 60_000;
      await target.timeout(dur, `Reached ${totalPoints} active infraction points`).catch(() => {});
    }

    await ModLog.create({
      guildId,
      odId: target.id,
      moderatorId: interaction.user.id,
      action: 'warn',
      reason
    });

    try {
      await target.send({
        embeds: [
          EmbedHelper.warning(
            i18n.t('moderation.warn.dmNotify', guildId, { server: interaction.guild!.name }),
            `**${i18n.t('moderation.kick.reason', guildId, { reason })}**`
          )
        ]
      });
    } catch (error) {
        logger.debug('warn: suppressed error', error);
      }

    await interaction.reply({
      embeds: [
        EmbedHelper.success(
          i18n.t('moderation.warn.success', guildId, { user: target.user.tag }),
          [
            i18n.t('moderation.kick.reason', guildId, { reason }),
            i18n.t('moderation.warn.count', guildId, { count: counted.length.toString() }),
            `**Infraction Points:** +${points} (Active total: ${totalPoints})`
          ].join('\n')
        )
      ]
    });
  }
};

const DAY_MS = 24 * 60 * 60 * 1000;
const MUTE_MS = 60 * 60 * 1000;
const TEMPBAN_MS = 7 * DAY_MS;
const SEVERITY: Record<string, number> = { mute: 1, kick: 2, tempban: 3, ban: 4 };

async function applyWarningActions(
  interaction: ChatInputCommandInteraction,
  target: GuildMember,
  warnings: { date: string | Date }[],
  settings: any,
  guildId: string
): Promise<void> {
  const rules: any[] = Array.isArray(settings?.warningActions) ? settings.warningActions : [];
  const now = Date.now();

  const due = rules
    .filter((r) => SEVERITY[r?.action] && Number(r.count) > 0)
    .filter((r) => {
      const since = now - Math.max(1, Number(r.days) || 1) * DAY_MS;
      return warnings.filter((w) => new Date(w.date).getTime() >= since).length === Number(r.count);
    })
    .sort((a, b) => SEVERITY[b.action] - SEVERITY[a.action])[0];
  if (!due) return;

  const reason = `Automatic: ${due.count} warnings within ${due.days} days`;
  try {
    if (due.action === 'mute' && target.moderatable) {
      await target.timeout(MUTE_MS, reason);
    } else if (due.action === 'kick' && target.kickable) {
      await target.kick(reason);
    } else if ((due.action === 'ban' || due.action === 'tempban') && target.bannable) {
      await interaction.guild!.members.ban(target.id, { reason });
      if (due.action === 'tempban') {
        await scheduleTempAction({ type: 'ban', guildId, userId: target.id, expiresAt: now + TEMPBAN_MS, reason, moderatorId: interaction.user.id });
      }
    } else {
      return;
    }
    await ModLog.create({ guildId, odId: target.id, moderatorId: interaction.client.user.id, action: due.action, reason });
  } catch (error) {
    logger.warn(`warn: automatic ${due.action} failed: ${(error as Error)?.message || error}`);
  }
}

export default command;
