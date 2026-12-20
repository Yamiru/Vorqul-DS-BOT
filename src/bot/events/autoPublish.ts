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

import { ChannelType, Client, Events, Message } from 'discord.js';
import { GuildSettings } from '../../utils/models.js';
import { logger } from '../../utils/logger.js';

const event = {
  name: Events.MessageCreate,
  execute: async (_client: Client, message: Message) => {
    if (!message.guildId || message.channel.type !== ChannelType.GuildAnnouncement || message.system) return;

    const settings: any = await GuildSettings.findOne({ guildId: message.guildId });
    if (settings?.autoPublish?.enabled !== true) return;

    await message.crosspost().catch((error: unknown) =>
      logger.warn(`Auto-publish failed in ${message.channelId}: ${(error as Error)?.message || error}`));
  },
};

export default event;
