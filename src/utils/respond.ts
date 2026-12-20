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

import type { ChatInputCommandInteraction, InteractionReplyOptions } from 'discord.js';

export function respond(interaction: ChatInputCommandInteraction, payload: InteractionReplyOptions): Promise<unknown> {
  if (interaction.deferred || interaction.replied) {
    const { flags: _flags, ...rest } = payload as any;
    return interaction.editReply(rest);
  }
  return interaction.reply(payload as any);
}
