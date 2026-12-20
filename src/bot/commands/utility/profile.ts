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

import { SlashCommandBuilder, ChatInputCommandInteraction, AttachmentBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import { UserData, ActivityStreak } from '../../../utils/models.js';
import { getDatabase } from '../../../utils/database.js';
import { renderProfileCard } from '../../../utils/profileCard.js';
import { syncUserAchievements, getUserBadges } from '../../modules/achievements.js';
import type { Command } from '../../types.js';

const COLOR_COST = 200;

function xpForLevel(level: number): number {
  return 5 * level * level + 50 * level + 100;
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('profile')
    .setDescription('View or customize your profile card and badges')
    .addSubcommand((sub) =>
      sub
        .setName('view')
        .setDescription('View your or another member\'s profile card')
        .addUserOption((opt) => opt.setName('user').setDescription('Member to view').setRequired(false))
    )
    .addSubcommand((sub) =>
      sub
        .setName('bio')
        .setDescription('Set a short bio on your profile card')
        .addStringOption((opt) =>
          opt.setName('text').setDescription('Your bio (leave empty to clear)').setMaxLength(100).setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('color')
        .setDescription(`Customize your profile card accent color (${COLOR_COST} coins)`)
        .addStringOption((opt) =>
          opt
            .setName('hex')
            .setDescription('Hex color (e.g. #ec4899, #22c55e, #f59e0b)')
            .setRequired(true)
        )
    ),

  category: 'utility',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const sub = interaction.options.getSubcommand();
    const db = getDatabase();

    if (sub === 'bio') {
      const text = (interaction.options.getString('text') || '').trim().slice(0, 100);
      await db.upsert('user_profiles', { guild_id: guildId, user_id: interaction.user.id, bio: text || null }, ['guild_id', 'user_id']);
      await interaction.reply({
        content: text ? `✅ Profile bio updated to: **${text}**` : '✅ Profile bio cleared.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'color') {
      const raw = interaction.options.getString('hex', true).trim();
      const match = /^#?([0-9a-fA-F]{6})$/.exec(raw);
      if (!match) {
        await interaction.reply({
          content: '❌ Please provide a valid 6-digit hex color (e.g. `#ec4899`).',
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
      const hex = `#${match[1].toLowerCase()}`;
      const member = await interaction.guild?.members.fetch(interaction.user.id).catch(() => null);
      const isBooster = Boolean(member?.premiumSinceTimestamp);
      if (!isBooster) {
        const paid = await db.decrementIfAtLeast('user_data', 'balance', COLOR_COST, {
          user_id: interaction.user.id,
          guild_id: guildId,
        });
        if (!paid) {
          await interaction.reply({
            content: `❌ You need **${COLOR_COST} coins** in your wallet to change your profile color (or boost the server for free customization!).`,
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
      }
      await db.upsert('user_profiles', { guild_id: guildId, user_id: interaction.user.id, accent_color: hex }, ['guild_id', 'user_id']);
      await interaction.reply({
        content: `🎨 Profile accent color updated to **${hex}** (${isBooster ? 'free Booster perk!' : `-${COLOR_COST} coins`}).`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    // view
    const target = interaction.options.getUser('user') || interaction.user;
    await interaction.deferReply();

    let userData = await UserData.findOne({ odId: target.id, guildId });
    if (!userData) {
      userData = await UserData.create({ odId: target.id, guildId });
    }

    const newlyUnlocked = await syncUserAchievements(guildId, target.id, userData);
    if (newlyUnlocked.length > 0) {
      userData = (await UserData.findOne({ odId: target.id, guildId })) || userData;
    }

    const [badges, streakDoc, customProfile] = await Promise.all([
      getUserBadges(guildId, target.id),
      ActivityStreak.findOne({ guildId, odId: target.id }).catch(() => null),
      db.findOne<{ bio?: string; accent_color?: string }>('user_profiles', { guild_id: guildId, user_id: target.id }),
    ]);

    const marriage =
      (await db.findOne('marriages', { guild_id: guildId, user1_id: target.id })) ||
      (await db.findOne('marriages', { guild_id: guildId, user2_id: target.id }));

    let partnerTag: string | null = null;
    if (marriage) {
      const partnerId = marriage.user1_id === target.id ? marriage.user2_id : marriage.user1_id;
      const partner = await interaction.client.users.fetch(partnerId).catch(() => null);
      partnerTag = partner ? partner.username : partnerId;
    }

    const level = Number(userData.level) || 1;
    const xp = Number(userData.xp) || 0;
    const xpNeeded = xpForLevel(level);
    const balance = Number(userData.balance) || 0;
    const bank = Number(userData.bank) || 0;
    const reputation = Number(userData.reputation) || 0;
    const messages = Number(userData.messages) || 0;
    const streak = Number(streakDoc?.currentStreak) || 0;

    const member = await interaction.guild?.members.fetch(target.id).catch(() => null);
    const accent =
      customProfile?.accent_color ||
      (member?.displayHexColor && member.displayHexColor !== '#000000' ? member.displayHexColor : '#5865F2');

    const png = await renderProfileCard({
      username: member?.displayName || target.username,
      avatarUrl: target.displayAvatarURL({ extension: 'png', size: 256 }),
      level,
      xp,
      xpNeeded,
      balance,
      bank,
      reputation,
      messages,
      streak,
      partnerTag,
      bio: customProfile?.bio || null,
      badges,
      accentColor: accent,
    });

    const unlockNotice = newlyUnlocked.length > 0
      ? `🎉 Unlocked: ${newlyUnlocked.map((b) => `${b.emoji} **${b.name}** (+${b.reward})`).join(', ')}`
      : undefined;

    if (png) {
      const file = new AttachmentBuilder(png, { name: 'profile.png' });
      await interaction.editReply({ content: unlockNotice, files: [file] });
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(accent as any)
      .setAuthor({ name: member?.displayName || target.username, iconURL: target.displayAvatarURL() })
      .setDescription(customProfile?.bio || null)
      .addFields(
        { name: 'Level', value: `${level} (${xp}/${xpNeeded} XP)`, inline: true },
        { name: 'Wallet / Bank', value: `${balance} / ${bank}`, inline: true },
        { name: 'Messages / Streak', value: `${messages} / ${streak}d`, inline: true },
        { name: 'Reputation', value: `${reputation}`, inline: true },
        { name: 'Partner', value: partnerTag ? `💍 ${partnerTag}` : '—', inline: true },
        {
          name: 'Badges',
          value: badges.length > 0 ? badges.map((b) => `${b.emoji} ${b.name}`).join(' · ') : 'None yet',
        }
      );

    await interaction.editReply({ content: unlockNotice, embeds: [embed] });
  },
};

export default command;
