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
  Client,
  MessageReaction,
  PartialMessageReaction,
  User,
  PartialUser,
} from 'discord.js';
import { GuildSettings } from '../../utils/models.js';
import { handleStarboardReaction } from '../modules/starboardCore.js';
import { logger } from '../../utils/logger.js';

export default function starboardHandler(client: Client) {
  const onReaction = async (
    reaction: MessageReaction | PartialMessageReaction,
    user: User | PartialUser
  ) => {
    try {
      if (!reaction.message.guild) return;
      const settings = await GuildSettings.findOne({ guildId: reaction.message.guild.id });
      if (!settings) return;
      await handleStarboardReaction(settings, reaction, user);
    } catch (error) {
      logger.error('Starboard error:', error as Error);
    }
  };

  client.on('messageReactionAdd', onReaction);
  client.on('messageReactionRemove', onReaction);
}
