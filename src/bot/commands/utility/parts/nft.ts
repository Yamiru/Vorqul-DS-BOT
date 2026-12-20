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
  AutocompleteInteraction
} from 'discord.js';
import type { Command } from '../../../types.js';
import { logger } from '../../../../utils/logger.js';

const nftCache: Map<string, { data: any; timestamp: number }> = new Map();
const CACHE_DURATION = 5 * 60 * 1000;

const nftCacheSweeper = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of nftCache) {
    if (now - entry.timestamp > CACHE_DURATION) nftCache.delete(key);
  }
}, CACHE_DURATION);
nftCacheSweeper.unref?.();


const popularCollections = [
  { name: 'Bored Ape Yacht Club', value: 'boredapeyachtclub' },
  { name: 'CryptoPunks', value: 'cryptopunks' },
  { name: 'Azuki', value: 'azuki' },
  { name: 'Mutant Ape Yacht Club', value: 'mutant-ape-yacht-club' },
  { name: 'Doodles', value: 'doodles-official' },
  { name: 'Clone X', value: 'clonex' },
  { name: 'Pudgy Penguins', value: 'pudgypenguins' },
  { name: 'Moonbirds', value: 'proof-moonbirds' },
  { name: 'DeGods', value: 'degods' },
  { name: 'Milady Maker', value: 'milady' },
];

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('nft')
    .setDescription('Show information about an NFT collection')
    .addStringOption(option =>
      option
        .setName('collection')
        .setDescription('Collection name (OpenSea slug)')
        .setRequired(true)
        .setAutocomplete(true)
    ),

  category: 'utility',
  cooldown: 15,

  async execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply();

    try {
      const collection = interaction.options.getString('collection', true).toLowerCase();

      const cached = nftCache.get(collection);
      let data;

      if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
        data = cached.data;
      } else {
        data = await fetchNFTData(collection);
        if (data) {
          nftCache.set(collection, { data, timestamp: Date.now() });
        }
      }

      if (!data) {
        await interaction.editReply({
          content: '❌ Could not load that collection. Check the name (OpenSea slug) or try again later.'
        });
        return;
      }

      const floorChange = data.floorPriceChange || 0;
      const changeEmoji = floorChange >= 0 ? '📈' : '📉';
      const changeColor = floorChange >= 0 ? 0x57f287 : 0xed4245;

      const embed = new EmbedBuilder()
        .setTitle(`🖼️ ${data.name}`)
        .setDescription(data.description ? data.description.slice(0, 200) + '...' : 'Bez popisu')
        .setColor(changeColor)
        .setThumbnail(data.imageUrl)
        .addFields(
          { name: '💎 Floor Price', value: `${data.floorPrice.toFixed(4)} ETH`, inline: true },
          { name: `${changeEmoji} 24h`, value: `${floorChange >= 0 ? '+' : ''}${floorChange.toFixed(2)}%`, inline: true },
          { name: '📊 Volume (24h)', value: `${data.volume24h.toFixed(2)} ETH`, inline: true },
          { name: '🏷️ Total Volume', value: `${formatVolume(data.totalVolume)} ETH`, inline: true },
          { name: '👥 Owners', value: data.numOwners?.toLocaleString() || 'N/A', inline: true },
          { name: '🎨 Items', value: data.totalSupply?.toLocaleString() || 'N/A', inline: true }
        )
        .setFooter({ text: 'Data from OpenSea' })
        .setTimestamp();

      if (data.bannerUrl) {
        embed.setImage(data.bannerUrl);
      }

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      logger.error('NFT command error:', error);
      await interaction.editReply({
        content: '❌ An error occurred while fetching data. Try again later.'
      });
    }
  },

  async autocomplete(interaction: AutocompleteInteraction) {
    const focused = interaction.options.getFocused().toLowerCase();

    const filtered = popularCollections
      .filter(col =>
        col.name.toLowerCase().includes(focused) ||
        col.value.includes(focused)
      )
      .slice(0, 25);

    await interaction.respond(
      filtered.map(col => ({ name: col.name, value: col.value }))
    );
  }
};

async function fetchNFTData(slug: string): Promise<any> {
  try {
    const response = await fetch(
      `https://api.opensea.io/api/v2/collections/${encodeURIComponent(slug)}`,
      {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'VorqulDSBot/3.0'
        },
        signal: AbortSignal.timeout(10000)
      }
    );

    if (response.ok) {
      const data = await response.json() as any;

      return {
        name: data.name,
        description: data.description,
        imageUrl: data.image_url,
        bannerUrl: data.banner_image_url,
        floorPrice: parseFloat(data.stats?.floor_price || 0),
        floorPriceChange: parseFloat(data.stats?.floor_price_24h_percent_change || 0),
        volume24h: parseFloat(data.stats?.one_day_volume || 0),
        totalVolume: parseFloat(data.stats?.total_volume || 0),
        numOwners: data.stats?.num_owners,
        totalSupply: data.stats?.total_supply
      };
    }

    return null;
  } catch (error) {
    logger.error('Error fetching NFT data:', error);
    return null;
  }
}

function formatVolume(volume: number): string {
  if (volume >= 1e6) return (volume / 1e6).toFixed(2) + 'M';
  if (volume >= 1e3) return (volume / 1e3).toFixed(2) + 'K';
  return volume.toFixed(2);
}

export default command;
