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

export async function guildChannelTypes(guildId: string): Promise<Map<string, number> | null> {
  const botToken = process.env.DISCORD_TOKEN;
  if (!botToken) return null;
  try {
    const response = await fetch(`https://discord.com/api/v10/guilds/${guildId}/channels`, {
      headers: { Authorization: `Bot ${botToken}` },
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) return null;
    const channels = (await response.json()) as { id: string; type: number }[];
    return new Map(channels.map((channel) => [String(channel.id), Number(channel.type)]));
  } catch {
    return null;
  }
}
