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

import 'dotenv/config';
import {
  Client,
  GatewayIntentBits,
  Partials,
  Collection,
  REST,
  Routes,
  Events,
  InteractionContextType,
  Options
} from 'discord.js';
import fs from 'fs';
import { createHash } from 'crypto';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { logger } from '../utils/logger.js';
import { selectCommandsForRegistration, reportSelection } from './modules/commandRegistry.js';
import { initializeDatabase, getDatabase } from '../utils/database.js';
import { runSettingsMigrations } from '../utils/settingsMigrator.js';
import { reportError, reportFatal } from '../utils/errorReporter.js';
import { loadPlugins, startPluginWatcher, stopPluginWatcher } from './modules/pluginLoader.js';
import { getContextMenuPayloads } from './contextMenus/index.js';
import type { Command, Plugin } from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

declare module 'discord.js' {
  interface Client {
    commands: Collection<string, Command>;
    cooldowns: Collection<string, Collection<string, number>>;
    plugins: Collection<string, Plugin>;
  }
}

class VorqulBot {
  public client: Client;
  private token: string;

  constructor() {
    this.token = process.env.DISCORD_TOKEN || '';

    if (!this.token) {
      logger.error('DISCORD_TOKEN is not set in environment variables');
      process.exit(1);
    }

    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildModeration,
        GatewayIntentBits.GuildEmojisAndStickers,
        GatewayIntentBits.GuildIntegrations,
        GatewayIntentBits.GuildWebhooks,
        GatewayIntentBits.GuildInvites,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.DirectMessages,
        // Privileged: switch it on in the Developer Portal first, then set PRESENCE_INTENT=true (needed for the "Online" counter).
        ...(process.env.PRESENCE_INTENT === 'true' ? [GatewayIntentBits.GuildPresences] : []),
        GatewayIntentBits.DirectMessageReactions,
        GatewayIntentBits.MessageContent
      ],
      shards: 'auto',
      // Safe default: nothing pings @everyone/@here unless a sender opts in with its own allowedMentions.
      allowedMentions: { parse: ['users', 'roles'], repliedUser: false },
      makeCache: Options.cacheWithLimits({
        ...Options.DefaultMakeCacheSettings,
        MessageManager: 50
      }),
      sweepers: {
        ...Options.DefaultSweeperSettings,
        messages: { interval: 3600, lifetime: 1800 }
      },
      partials: [Partials.Channel, Partials.Message, Partials.Reaction, Partials.User, Partials.GuildMember]
    });

    this.client.commands = new Collection();
    this.client.cooldowns = new Collection();
    this.client.plugins = new Collection();
  }

  async loadCommands(): Promise<void> {
    const commandsPath = path.join(__dirname, 'commands');
    const commandFolders = fs.readdirSync(commandsPath);

    for (const folder of commandFolders) {
      const folderPath = path.join(commandsPath, folder);
      const stat = fs.statSync(folderPath);

      if (!stat.isDirectory()) continue;

      const commandFiles = fs
        .readdirSync(folderPath)
        .filter((file) => (file.endsWith('.ts') || file.endsWith('.js')) && !file.endsWith('.d.ts'));

      for (const file of commandFiles) {
        const filePath = path.join(folderPath, file);
        try {
          const command = await import(pathToFileURL(filePath).href);
          const cmd = command.default || command;

          if ('data' in cmd && 'execute' in cmd) {
            this.client.commands.set(cmd.data.name, cmd);
            logger.debug(`Loaded command: ${cmd.data.name}`);
          } else {
            logger.warn(`Command ${file} is missing required properties`);
          }
        } catch (error) {
          logger.error(`Failed to load command ${file}:`, error as Error);
        }
      }
    }

    logger.info(`Loaded ${this.client.commands.size} commands`);
  }

  async loadEvents(): Promise<void> {
    const eventsPath = path.join(__dirname, 'events');
    const eventFiles = fs
      .readdirSync(eventsPath)
      .filter((file) => (file.endsWith('.ts') || file.endsWith('.js')) && !file.endsWith('.d.ts'));

    let loaded = 0;

    for (const file of eventFiles) {
      const filePath = path.join(eventsPath, file);
      try {
        const event = await import(pathToFileURL(filePath).href);
        const evt: any = event.default || event;

        if (typeof evt === 'function') {
          evt(this.client);
          loaded++;
          logger.debug(`Loaded event (self-registered): ${evt.name || file}`);
          continue;
        }

        if (evt && typeof evt.execute === 'function' && evt.name) {
          const run = (...args: any[]) => {
            try {
              const result = evt.execute(this.client, ...args);
              if (result && typeof result.then === 'function') {
                result.catch((error: unknown) => reportError(`event:${evt.name}`, error));
              }
            } catch (error) {
              reportError(`event:${evt.name}`, error);
            }
          };
          if (evt.once) {
            this.client.once(evt.name, run);
          } else {
            this.client.on(evt.name, run);
          }
          loaded++;
          logger.debug(`Loaded event: ${evt.name}`);
          continue;
        }

        logger.warn(`Skipping event ${file}: neither a function nor a valid { name, execute } object`);
      } catch (error) {
        logger.error(`Failed to load event ${file}:`, error as Error);
      }
    }

    logger.info(`Loaded ${loaded} of ${eventFiles.length} events`);
  }

  async registerCommands(): Promise<void> {
    const rest = new REST({ version: '10' }).setToken(this.token);

    try {
      logger.info('Registering slash commands...');

      const clientId = process.env.DISCORD_CLIENT_ID;
      if (!clientId) {
        logger.error('DISCORD_CLIENT_ID is not set');
        return;
      }

      const total = this.client.commands.size;
      const selection = selectCommandsForRegistration(this.client.commands);
      reportSelection(selection, total);

      const body = [
        ...selection.selected.map((cmd) => ({
          ...cmd.data.toJSON(),
          contexts: cmd.guildOnly
            ? [InteractionContextType.Guild]
            : [InteractionContextType.Guild, InteractionContextType.BotDM]
        })),
        ...getContextMenuPayloads()
      ];
      // Skip the PUT when nothing changed since the last successful one (Discord rate-limits command registration).
      const hash = createHash('sha256').update(clientId).update(JSON.stringify(body)).digest('hex');
      const hashFile = path.join(process.env.DATA_PATH || './data', 'commands.hash');
      let previous = '';
      try { previous = fs.readFileSync(hashFile, 'utf-8').trim(); } catch { /* first run */ }
      if (previous === hash) {
        logger.info(`Slash commands unchanged (${body.length}), skipping registration`);
        return;
      }
      await rest.put(Routes.applicationCommands(clientId), { body });
      try {
        fs.mkdirSync(path.dirname(hashFile), { recursive: true });
        fs.writeFileSync(hashFile, hash, 'utf-8');
      } catch (error) {
        logger.debug('Could not store command hash', error as Error);
      }

      logger.info(`Registered ${body.length} of ${total} slash commands`);
    } catch (error) {
      logger.error('Failed to register commands:', error as Error);
      logger.error('If the cause is error 30032 (the 100 command limit), set DISABLED_COMMANDS in .env.');
    }
  }

  async start(): Promise<void> {
    try {
      await initializeDatabase();

      runSettingsMigrations();

      await this.loadCommands();
      await this.loadEvents();

      await loadPlugins(this.client);

      this.client.on(Events.Error, (error) => reportError('client:error', error));
      this.client.on(Events.ShardError, (error, shardId) => reportError(`client:shard:${shardId}`, error));
      this.client.on(Events.ShardDisconnect, (event, shardId) =>
        logger.warn(`Shard ${shardId} disconnected (code ${event.code}), discord.js reconnects`)
      );
      this.client.on(Events.ShardResume, (shardId, replayed) =>
        logger.info(`Shard ${shardId} resumed (${replayed} events replayed)`)
      );

      this.client.once(Events.ClientReady, () => {
        this.registerCommands().catch((error) => {
          reportError('bot:registerCommands', error);
        });
        startPluginWatcher(this.client, () => this.registerCommands());
      });

      await this.client.login(this.token);
    } catch (error) {
      logger.error('Failed to start bot:', error as Error);
      process.exit(1);
    }
  }
}

let shuttingDown = false;

async function shutdown(): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info('Shutting down...');

  const force = setTimeout(() => process.exit(1), 10000); // non-zero: a hung shutdown is not a clean exit
  force.unref?.();

  stopPluginWatcher();

  try {
    await bot.client.destroy();
  } catch (error) {
    reportError('bot:shutdown:client', error);
  }

  try {
    await getDatabase().close();
  } catch (error) {
    reportError('bot:shutdown:database', error);
  }

  process.exit(0);
}

process.on('SIGINT', () => {
  void shutdown();
});
process.on('SIGTERM', () => {
  void shutdown();
});

process.on('unhandledRejection', (reason) => {
  reportFatal('process:unhandledRejection', reason);
});

process.on('uncaughtException', (error) => {
  reportFatal('process:uncaughtException', error);
  try {
    getDatabase().flush();
  } catch (flushError) {
    reportFatal('process:uncaughtException:flush', flushError);
  }
  process.exit(1);
});

const bot = new VorqulBot();
bot.start().catch((error) => {
  reportFatal('bot:start', error);
  process.exit(1);
});

export default bot;
