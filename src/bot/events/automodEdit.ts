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

import { Client, Events, Message, PartialMessage } from 'discord.js';
import { GuildSettings } from '../../utils/models.js';
import { logger } from '../../utils/logger.js';
import { featureAllowed } from '../modules/channelGuard.js';
import { runAutomod } from './messageCreate.js';

// Without this, a harmless message edited into a scam link would never be checked.
const event = {
  name: Events.MessageUpdate,
  execute: async (_client: Client, before: Message | PartialMessage, after: Message | PartialMessage) => {
    if (!after.guild || before.content === after.content) return;

    try {
      const message = after.partial ? await after.fetch() : after;
      if (message.author.bot) return;

      const settings = await GuildSettings.findOne({ guildId: message.guild!.id });
      if (!settings || !featureAllowed(settings, 'automod', message.channel as any)) return;

      await runAutomod(message, settings, true);
    } catch (error) {
      logger.error('Automod check of an edited message failed:', error as Error);
    }
  }
};

export default event;
