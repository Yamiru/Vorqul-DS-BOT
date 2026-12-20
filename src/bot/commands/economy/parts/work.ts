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
  MessageFlags
} from 'discord.js';
import { EmbedHelper } from '../../../../utils/embedHelper.js';
import { UserData, GuildSettings } from '../../../../utils/models.js';
import { resolveEconomy } from '../../../../shared/featureConfig.js';
import { formatNumber, randomInt } from '../../../../utils/helpers.js';
import { getDatabase } from '../../../../utils/database.js';
import { withLock } from '../../../../utils/moderation.js';
import type { Command } from '../../../types.js';

const WORK_MESSAGES = [
  { job: 'Kitchen runner', action: 'carried plates until the lunch rush stopped' },
  { job: 'Delivery rider', action: 'brought a pizza to the wrong floor twice, then to the right one' },
  { job: 'Tutor', action: 'explained the same derivative three ways until one of them landed' },
  { job: 'Poster hanger', action: 'put up flyers for a band nobody has heard of' },
  { job: 'Night cashier', action: 'sold energy drinks to people who should have been asleep' },
  { job: 'Moving helper', action: 'carried a wardrobe down four flights of stairs' },
  { job: 'Dog walker', action: 'walked a dog that mostly walked you' },
  { job: 'Phone repair assistant', action: 'replaced a cracked screen and found a second crack under it' },
  { job: 'Translator', action: 'translated a manual nobody will read' },
  { job: 'Sound tech', action: 'unplugged and replugged one cable until the hum went away' },
  { job: 'Bike mechanic', action: 'fixed a flat and got oil on the one clean shirt' },
  { job: 'Library clerk', action: 'shelved a return pile taller than you' },
  { job: 'Mural helper', action: 'painted a wall the colour the client had just stopped liking' },
  { job: 'Laundry attendant', action: 'found a sock that belongs to nobody' },
  { job: 'Scooter collector', action: 'picked up scooters left in front of the station' }
];

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('work')
    .setDescription('Work to earn money'),

  category: 'economy',
  guildOnly: true,
  cooldown: 5,

  execute: (interaction: ChatInputCommandInteraction) => withLock(`econ:${interaction.guildId}:${interaction.user.id}`, async () => {
    const guildId = interaction.guildId!;
    const odId = interaction.user.id;

    const settings = await GuildSettings.findOne({ guildId });
    const economy = resolveEconomy(settings);
    const workCooldown = economy.workCooldown;
    const minReward = economy.workMinReward;
    const maxReward = economy.workMaxReward;
    const currencyName = economy.currencyName;
    const currencyEmoji = economy.currencyEmoji;

    let userData = await UserData.findOne({ odId, guildId });
    if (!userData) {
      userData = await UserData.create({ odId, guildId });
    }

    const lastWork = (userData as any).lastWork;
    const now = new Date();

    if (lastWork) {
      const timeSince = now.getTime() - lastWork.getTime();
      if (timeSince < workCooldown * 1000) {
        const timeLeft = Math.ceil((workCooldown * 1000 - timeSince) / 60000);
        await interaction.reply({
          embeds: [
            EmbedHelper.warning(
              '⏰ Cooldown',
              `You still need to wait **${timeLeft} minutes** before working again.`
            )
          ],
          flags: MessageFlags.Ephemeral
        });
        return;
      }
    }

    const reward = randomInt(minReward, maxReward);
    const workMessage = WORK_MESSAGES[Math.floor(Math.random() * WORK_MESSAGES.length)];

    await getDatabase().increment('user_data', { balance: reward }, {
      user_id: odId,
      guild_id: guildId
    });
    const newBalance = userData.balance + reward; // not assigned to the doc: save() would write a stale absolute balance
    (userData as any).lastWork = now;
    await userData.save();

    const embed = new EmbedBuilder()
      .setTitle(`💼 ${workMessage.job}`)
      .setDescription(
        `You worked as a **${workMessage.job}** and ${workMessage.action}.\n\n` +
        `**You earned:** ${currencyEmoji} ${formatNumber(reward)} ${currencyName}\n` +
        `**New balance:** ${currencyEmoji} ${formatNumber(newBalance)} ${currencyName}`
      )
      .setColor('#57F287')
      .setFooter({ text: `Next work in ${Math.round(workCooldown / 60)} minutes` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  })
};

export default command;
