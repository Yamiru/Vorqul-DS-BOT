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

export interface GuildEmoji { id: string; name: string; animated: boolean; value: string }

export async function fetchGuildEmojis(guildId: string): Promise<GuildEmoji[]> {
  const botToken = process.env.DISCORD_TOKEN;
  if (!botToken) return [];
  try {
    const response = await fetch(`https://discord.com/api/v10/guilds/${guildId}/emojis`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
      headers: { Authorization: `Bot ${botToken}` },
    });
    if (!response.ok) {
      console.error('Failed to fetch emojis:', response.status);
      return [];
    }
    const emojis = await response.json();
    return (Array.isArray(emojis) ? emojis : [])
      .filter((e: any) => e?.id && e?.name && e.available !== false)
      .map((e: any) => ({
        id: String(e.id),
        name: String(e.name),
        animated: !!e.animated,
        value: `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    console.error('Error fetching emojis:', error);
    return [];
  }
}
