# Vorqul DS BOT

![License](https://img.shields.io/badge/license-proprietary-orange.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-green.svg)
![Discord.js](https://img.shields.io/badge/discord.js-v14-blue.svg)
![Dashboard](https://img.shields.io/badge/dashboard-Next.js%2015-black.svg)

> **Website:** https://vorqul.com

<p align="center">
  <img src="https://i.imgur.com/CPbIZFT.png" width="200" alt="Vorqul DS BOT screenshot 1">
  <img src="https://i.imgur.com/XkHS6rA.png" width="200" alt="Vorqul DS BOT screenshot 2">
  <img src="https://i.imgur.com/FEfEC1t.png" width="200" alt="Vorqul DS BOT screenshot 3">
  <img src="https://i.imgur.com/tUtay2L.png" width="200" alt="Vorqul DS BOT screenshot 4">
</p>

Free to run on your own servers. The code is proprietary, see the [License](#license).

A self-hosted Discord bot with an optional web dashboard. It covers moderation,
auto-mod, leveling, economy, tickets and welcome cards, and also calculates a
**Server Health Score**, one number that shows whether your community is growing,
holding steady, or losing steam based on activity, retention and member churn.

**Your data stays with you.** Vorqul DS BOT has no telemetry and no analytics.
Nothing is sent to me or to any server of mine. Server settings and bot data live
on your own machine (JSON files or your own MySQL database). The bot only talks
to Discord and to the public services behind the features you switch on, such as
crypto prices, Minecraft status or RSS and social feeds.

**Your bot, your name.** You can change the bot's name and avatar in the [Discord Developer Portal](https://discord.com/developers/applications)
(your application, then *General Information* and *Bot*) whenever you like.

## Discord Demo and Support
**[https://discord.gg/jNVwwcQ](https://discord.gg/jNVwwcQ)**

## Why this exists

I run a few gaming communities and got tired of stitching together five
different bots (one for moderation, one for levels, another for tickets),
each with its own dashboard, its own quirks, its own monthly bill. Vorqul DS
BOT is the all-in-one I wanted: self-hosted, no paywall, and a dashboard that
doesn't get in the way. If it saves you the same hassle, good.

### Where it comes from

Vorqul DS BOT was created by merging two of my earlier bots, **Hercules** and
**OrderFlow**, into one project. Starting with **version 2.0+**, the complete
OrderFlow commission and order-management system (private order channels, custom
forms, staff claiming, status tracking, transcripts, 1–5★ customer reviews, staff
stats, and blacklist) lives directly in the same bot and dashboard, so there is
one install, one dashboard and one configuration instead of two.

## Features

The bot ships **100 top-level slash commands**. Discord caps global slash
commands at 100, so a few rarely used ones (`DISABLED_COMMANDS`, by default
crypto, matchmaking, gamestats, adventure, wordle, thisorthat, ship, marry,
connect4, digest and whatdidimiss) are left out of the `/` menu to leave room.
Every command still works with the `!` text prefix, and there are right-click
context menu actions too organized into **47 toggleable
modules**, each independently configurable from the dashboard or from Discord.
Every module can also be scoped to specific channels, from the dashboard or with
`/channels`.

The bot also comes with predefined texts for its messages and panels. You can
edit any of them in the dashboard or with `/texts`.

[Installation guide](https://vorqul.com/docs/install/vorqulbot) ·
[All features](https://vorqul.com/features/vorqulbot)

**Moderation & safety**
- Core actions: kick, ban, unban, softban, tempban, timeout, untimeout, mute,
  unmute, voice-mute, warn, note/notes, case history, clear/cleanup, jail/unjail,
  shadow-mute, lock/unlock/lockdown, slowmode, mass-nick, mass-role, permission
  check, alt-account detection, appeals
- AutoMod: spam, links, invites, caps, mass mentions, word blacklist,
  repeated text, excessive emoji/spoilers, zalgo text, phishing/lookalike
  domains, fake-Nitro links, crypto-scam patterns, custom regex rules, precise
  mass-mention counting and ghost-ping detection, each with its own action and
  threshold
- Anti-Nuke: watches channel/role delete-or-create, bans, kicks, webhook
  creation and mass role handouts, then punishes the offending account
  automatically (strip roles, kick or ban), with an owner and whitelist
  exemption
- Anti-Raid: detects join surges and auto-locks the server, plus a minimum
  account-age gate (kick, ban, timeout, quarantine role or log-only), with a
  pre-action DM to the rejected user
- Verification: button, reaction or captcha gate before new members can see
  the rest of the server
- Extended audit logging: messages, members, roles, channels, threads,
  invites, emojis, stickers, server boosts, bans/unbans, routed per category
  to their own log channel with a sane fallback chain
- Role persistence: gives a returning member back the roles they had before
  leaving
- Name history: tracks nickname and username changes
- Join Guard (`/joinguard`) & moderation review queue for suspicious joins and staff actions

**Members & roles**
- Welcome, goodbye and welcome-DM messages, plain text or embed, with live
  image welcome cards, variables and a saved-message library
- Auto-roles on join, reaction roles (buttons or dropdown menus, single- or
  multi-choice), role menus, temp/timed roles that expire on their own
- Invite tracking with an invite leaderboard

**Engagement**
- XP/leveling with role rewards, rank cards, voice XP and leaderboards, a
  configurable public leaderboard page (`/p/[guildId]/leaderboard` with limit,
  XP and message-count toggles)
- Teams (`/team`): create teams, assign multiple roles per team, log channel
  for team changes, automatic scheduled team stats, chat activity points, voice
  rewards, and an optional public Teams dashboard (`/p/[guildId]/teams`)
- Reputation (`/rep give|remove|check|leaderboard`) with cooldowns and an
  optional reward role
- Counting game with goals, a reward role and a persistent high score
- Birthdays: `/birthday set|view|list|remove`, a daily announcer and an
  optional role removed the next day
- Anonymous confessions with optional anonymous replies and a staff log
- Starboard, suggestions (with voting), live-button polls (auto-closing, with
  a winner crown), Question of the Day (`/qotd`), and forum automation
  (`/forum` auto-tags, auto-close, templates)

**Economy & games**
- Economy: balance, daily streak, work, pay/transfer, bank (deposit/withdraw,
  theft-proof), shop, player-to-player market, rob, and
  `/economy heist`, a button-based group robbery with balances re-checked right
  before it runs
- Ten independently-toggleable games: tic-tac-toe, Connect Four,
  rock-paper-scissors, trivia/quiz, dice, coin flip, magic 8-ball, matchmaking
  (find teammates), daily/weekly quests, and a game-stats leaderboard
- Giveaways with multiple winners, bonus-entry roles and reroll

**Content & community tools**
- Tickets with categories, staff claiming and transcripts. Optional public
  copies of a transcript, shared by link
- Modmail: members message the bot in DMs and each conversation opens as a
  private channel for staff. `//` at the start of a staff message keeps it
  internal. Closing posts a transcript to a log channel, and a user can be
  blocked
- Orders (commissions and store orders, `/order`): a Create order panel
  with a form (service, details, budget, deadline), a private channel per order,
  staff claim/unclaim, statuses (pending, in progress, awaiting customer,
  completed, cancelled), transcripts on close, 1 to 5 star reviews, staff
  statistics, a customer blacklist and one active order per customer
- Applications: a modal-based form posted for staff review, with an
  auto-granted role on acceptance
- Auto-responses to keywords/FAQs
- Sticky messages pinned to the bottom of a channel
- Tags: self-assignable roles by category, plus saved text replies with
  variables (`{user}`, `{server}`, `{arg1}`...), conditions
  (`{if:args}`, `{if:role:ID}`), a required role and a role to give
- RSS and Atom feeds posted on a new article, every few minutes, or daily at a
  set time, with an optional role mention and text
- Social-account watchers (YouTube, per-server Twitch with each server's own
  Client ID & Secret in the Socials tab, Reddit, RSS) posted straight to a
  channel
- Reminders (`/tools reminder`)
- Events (`/event create|list|cancel`) with Going / Maybe / Not going buttons and
  a reminder 15 minutes before the start

**Utility & tools**
- Server info, user info, avatar, member count, invite tracking, "what did I
  miss" and "why was I banned" lookups
- AFK status with automatic return detection
- Channel stats: locked voice channels that show live numbers (members, online,
  bots, in voice, boosts, banned, ...). Switch each one on or off, rename it, and
  choose whether they sit in their own category or stay where you put them. They
  refresh every 30 minutes by default, and you can set a shorter or longer interval
  (5 to 1440 minutes). Discord allows only two renames per channel every ten
  minutes, so very short intervals are capped by that
- Join-to-create voice channels: joining the hub makes your own channel, which
  disappears when it is empty. Pick a control text channel in the dashboard and
  the bot posts a panel there where players lock or unlock their channel, set a
  member limit, rename it or protect it with a password (others get in with
  `/tempchannel join` or the *Join with password* button). Passwords are stored
  hashed and guesses are limited to five per ten minutes
- Voice-time and message-count stats with leaderboards
- Game-server status monitoring (e.g. Minecraft)
- Crypto prices and price alerts
- Structured channel/role backup and restore (`/backup`)
- Configuration snapshots (`/snapshot`): save the server's entire bot
  configuration (modules, automod, welcome, economy, everything) and roll it
  back later. Restoring auto-saves a safety snapshot first, so you can undo
  the restore too
- Outgoing webhooks (HMAC-signed) for your own integrations
- Prefix-command support: every slash command also works with `!`

**Web dashboard (optional)**
- Discord OAuth2 login with an e-mail allowlist, plus an optional shared
  password gate in front of the entire dashboard
- Multi-server switcher, per-module toggles across all 47 modules in 6 groups
- Settings tabs for the things you would otherwise do with commands: Security
  (anti-raid, plus anti-nuke limits per action and whitelisted roles and users),
  Server tools (Join Guard, Question of the Day, role persistence, level roles,
  forum rules) and Tracking (invite rewards, voice stats)
- Panel access by role: let a role change only the sections you tick, for
  example a moderator who handles tickets and warnings but cannot touch
  backups, plugins, API keys or webhooks
- Settings history with a one-click revert, and a live preview of the
  welcome and goodbye messages
- Built-in **Web Setup Wizard (`/setup`)**: starting `npm start` without a
  `.env` file launches the setup UI to configure all environment variables,
  auto-generates `NEXTAUTH_SECRET`, saves `.env` (`0600`), and **automatically
  locks `/setup` and `/api/setup-check` (404)** once `.env` exists
- Per-channel feature scoping (everywhere / only here / all except, with
  category support) editable from Discord or the dashboard
- Embed builder with a saved-message library, welcome/goodbye/DM builder
- Analytics: messages/day, joins vs. leaves, an activity heatmap, growth
  forecast, top channels/members/commands, member-by-role breakdown,
  **Staff Activity (ModStats)**, moderation analytics and ticket analytics,
  plus the **Server Health Score**
- Reaction-role panel builder with a saved-panel library
- Hashed API keys for a public read-only REST API (`/api/v1/...`)
- Audit log of moderation and dashboard changes
- Instance name: show your community's name next to the product name (full
  white-label needs a commercial license)
- Full UI translation in 9 languages: English, Slovak, Czech, German,
  Polish, Russian, Spanish, Japanese, Turkish
- Custom text overrides: rewrite any string the bot says, per server, without
  touching code

**Plugin system**
- Drop-in plugins with their own slash commands and Discord event handlers,
  no core code changes needed
- Sandboxed from the rest of the config, with a context object (`ctx.client`,
  `ctx.embed`, `ctx.logger`, `ctx.t()`, `ctx.readData`/`writeData`) instead of
  importing internal paths
- Plugins tab in the dashboard: version, status, commands and settings of every
  plugin, plus install (from a `.zip`), enable, disable and uninstall for the bot
  owner, all picked up by the running bot within a few seconds, no restart needed
- Plugins can declare global settings (bot owner) and per-server settings with channel
  pickers and lists (server managers) in their manifest, and read them live with
  `ctx.getSettings()` / `ctx.getGuildSettings()`
- Ships with a complete working example at `plugins/sample_plugin/` and three
  ready-to-use plugins: **Minecraft status** (`plugins/minecraft_status/`, see
  its own README) with live server panels, player count, online/offline
  notifications and a configurable update interval, **Fear & Greed**
  (`plugins/fear_greed/`, see its own README) with `/feargreed` plus an
  optional scheduled post to a channel, and **Server Stats**
  (`plugins/server_stats/`, see its own README) for live auto-renamed counter
  channels (members, online, voice, boosts, bots, channels, roles) and
  `/serverstats`

## Requirements

- Node.js 18+ (20 recommended)
- A Discord bot application: [discord.com/developers/applications](https://discord.com/developers/applications)
- A database backend, pick one:
  - **JSON**: zero setup, one file per table under `data/json/`. This is the
    real default in practice, since `DATABASE_TYPE=sqlite` currently also
    falls back to JSON storage (see the note below), so most self-hosted
    instances run on it.
  - **MySQL / MariaDB**: best for large servers, recommended once a server
    outgrows JSON files. Note the caveat below before relying on it for a
    multi-instance setup. MySQL 8 or newer (not MariaDB) can answer with
    `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`. Set `DB_SSL=true` to connect over TLS,
    or `DB_ALLOW_PUBLIC_KEY=true` if the database sits on a private network.

> **`DATABASE_TYPE=sqlite` is not a separate engine yet.** Setting it logs a
> warning and transparently uses the same JSON storage as `DATABASE_TYPE=json`,
> since no native SQLite driver is wired up in this version. This is safe
> (your data is still saved), just not literally SQLite. Use `mysql` if you
> need a real SQL backend. Older copies of this README also mentioned
> MongoDB. The bot has never used MongoDB.

> **`DATABASE_TYPE` only covers runtime data** (economy, moderation logs,
> tickets, giveaways, and so on). Per-server settings - prefix, language,
> modules, automod/antiraid, welcome messages, everything configured through
> `/settings` or the dashboard - always live in `<DATA_PATH>/json/guild_settings.json`,
> whichever backend you pick.

## Quick start

**No need to edit the `.env` file by hand.** The project ships with a built-in
**Web Setup Wizard** (`/setup`). Start it with `npm start` (or press start on
Pterodactyl) while there is no `.env` yet, open `http://<your-ip>:3000/setup`
and fill in the form. It checks the required values, generates
`NEXTAUTH_SECRET` for you, runs OAuth2 and redirect diagnostics, and saves the
`.env` file. After that it locks itself (HTTP 404). Prefer to do it by hand?
Copy `.env.example` to `.env` instead.

### Pterodactyl (recommended)

Import the egg `egg-vorqul-d-s-bot.json`, upload the files via SFTP, fill in the
Startup variables (token, client ID, etc.) and hit start. The first boot installs
dependencies and compiles the code on its own.

- Node.js egg startup: `npm start`
- Python launcher egg startup: `python3 bot.py`

### Docker

```bash
cp .env.example .env       # fill in DISCORD_TOKEN, DISCORD_CLIENT_ID, ...
docker compose up -d       # JSON storage
docker compose --profile mysql up -d   # with MySQL (set DATABASE_TYPE=mysql and DB_HOST=mysql)
```

The first start compiles the bot and the dashboard, which takes a few minutes.
Data, logs, plugins and the build live in named volumes, so they survive
`docker compose up -d --build`. To update: `git pull && docker compose up -d --build`.

### Local / VPS

```bash
git clone https://github.com/Yamiru/Vorqul-DS-BOT.git
cd Vorqul-DS-BOT

# 1. install dependencies
npm install

# 2. (optional) copy and edit .env manually, or skip this step and run
#    `npm start` directly to open the Web Setup Wizard at http://<ip>:3000/setup
cp .env.example .env

# 3. run it
npm start          # production (launches Web Setup Wizard if .env is missing)
npm run dev        # development with hot reload
python3 bot.py     # alternative Python launcher
```

If the dashboard is enabled it listens on `DASHBOARD_PORT` (default `3000`),
for example `http://localhost:3000`. It works over plain `http` or `https`,
on an IP, an IP:port or a domain. Leave `NEXTAUTH_URL` empty and it detects
the address from each request. Just add every address you use as a redirect
(`<address>/api/auth/callback/discord`) in the Discord developer portal.

## Configuration

Everything is driven by environment variables. Copy `.env.example` to `.env`
and edit it. Each variable is documented inline. The essentials:

| Variable | Required | What it does |
|----------|----------|--------------|
| `DISCORD_TOKEN` | yes | Your bot token |
| `DISCORD_CLIENT_ID` | yes | Application/Client ID (slash commands + dashboard) |
| `DISCORD_CLIENT_SECRET` | dashboard only | OAuth2 client secret |
| `DATABASE_TYPE` | yes | `json` or `mysql` (see the database note above) |
| `NEXTAUTH_URL` | dashboard only | Optional. Public dashboard URL for the OAuth redirect. **Leave empty** to auto-detect it per request (works over http/https, IP, IP:port or domain). Set it only to pin the dashboard to one fixed address |
| `NEXTAUTH_SECRET` | dashboard only | Random session secret (`openssl rand -hex 32`) |
| `DASHBOARD_PASSWORD` | optional | Extra shared password in front of the whole dashboard, including Discord sign-in |
| `SETUP_CHECK_ENABLED` | optional | Set `false` to disable `/setup` and `/api/setup-check` even without `.env`. Once `.env` exists, `/setup` and `/api/setup-check` are **automatically blocked (404)** |
| `TRUST_PROXY` | optional | Set `true` only behind a reverse proxy that appends the client IP; rate limits then read the last `X-Forwarded-For` entry. Otherwise the header is ignored and all visitors share one bucket |
| `BOT_OWNER_ID` | recommended | Unlocks owner-only commands |
| `ALLOWED_EMAILS` / `ALLOWED_IDS` | optional | Dashboard allowlist, by email or Discord user ID (combined) |
| `DISABLED_COMMANDS` | optional | Comma-separated slash commands to omit from `/` menu (pre-filled with 11 rarely used commands to stay within Discord's 100-command limit; they still work via the `!` prefix) |
| `AUTO_BACKUP` / `BACKUP_KEEP` | optional | Daily backup of the bot data, and how many to keep (default `true` / `7`) |

### First-time Setup & Diagnostics

If `.env` does not exist yet, `npm start` automatically launches the **Web Setup
Wizard** at `/setup` (port `3000` by default), where you can fill in your
configuration and run OAuth2/redirect diagnostics. Once `.env` is saved (or
already exists on disk), `/setup`, `/api/setup` and `/api/setup-check` are
**automatically locked (HTTP 404)**.

### Backups

- `AUTO_BACKUP=true` (default) copies the bot's data (`data/json`) every day at
  04:00 into `data/auto-backups/` and keeps the newest `BACKUP_KEEP` (default 7).
- List and restore: `node scripts/backup.mjs list`, then
  `node scripts/backup.mjs restore <name> --yes`. Stop the bot first, the bot
  keeps its tables in memory and would write the old data back. A copy of the
  current data is kept before a restore.
- With `DATABASE_TYPE=mysql` the runtime data is in MySQL, so back that up with
  `mysqldump`. Only the per-server settings are in `data/json` either way.
- The dashboard's Backup tab saves a server's structure and settings, and can
  download one server's bot data as JSON.

Module defaults, automod thresholds, colors and economy settings live in
`src/config/config.json` and can also be toggled per-server from the dashboard.

## Localization

Bot strings and the dashboard UI share one set of locale files in
`src/locales/`. Shipped languages, all 100% complete and verified key-for-key
against `en.json`: **English** (`en`, default), **Slovak** (`sk`), **Czech**
(`cs`), **German** (`de`), **Polish** (`pl`), **Russian** (`ru`), **Spanish**
(`es`), **Japanese** (`ja`), **Turkish** (`tr`).

To add a language:
1. `npm run i18n:add -- <code>` scaffolds `src/locales/<code>.json` from `en.json`.
2. Add `{ code: '<code>', label: '…', flag: '…' }` to `src/shared/languages.ts`.
   This is the single registry that both the bot's slash commands and the
   dashboard's language picker read from (**not** `supportedLanguages` in
   `config.json`, which is metadata only and not read by the running code).
3. Add the matching `import` to `src/dashboard/lib/i18n.ts`'s bundle map.
4. Translate the `[TODO]`-marked values by hand, then run `npm run i18n:check`.

## Writing a plugin

1. Make a folder under `plugins/`.
2. Add a `manifest.json`. `main` must point at a `.js` or `.mjs` file. A `.ts`
   entry point is rejected, since the bot runs compiled JavaScript:

```json
{
  "name": "my_plugin",
  "version": "1.0.0",
  "author": "Your Name",
  "description": "What it does",
  "main": "index.js",
  "enabled": true
}
```

3. Add an `index.js` that default-exports a plugin object (write it directly
   in JavaScript, or write TypeScript and compile it to `.js` yourself before
   shipping):

```javascript
export default {
  name: 'my_plugin',
  version: '1.0.0',
  author: 'Your Name',
  description: 'What it does',
  commands: [],
  events: [],
  onLoad: async (ctx) => { /* ctx.client, ctx.embed, ctx.logger, ctx.t, ... */ },
  onUnload: async (ctx) => { /* ... */ },
};
```

There's a complete, working example at `plugins/sample_plugin/`: one slash
command, one event handler and a counter persisted across restarts (ships
disabled - set `"enabled": true` to try it). For a manifest with global and
per-server settings, see `plugins/minecraft_status/manifest.json` or
`plugins/fear_greed/manifest.json`, and the matching `index.js` for how a
plugin reads them with `ctx.getSettings()` / `ctx.getGuildSettings()`.

## Orders setup

You can run commissions and store orders right in Discord, aimed at
freelancers, development teams, studios and service communities. Set it up in
the dashboard (**Orders and support → Orders**) or with commands:

1. `/order setup staff_role:@Staff logs_channel:#order-logs` (optional:
   `category`, `reviews_channel`, `delete_after`, `transcript_limit`).
2. `/order panel` in the channel where customers should order.

Customers press *Create order*, fill in a short form, get a private channel,
follow the status there and rate the order from 1 to 5 stars after it closes.
Staff claim or release orders with a button, update the status from a menu or
with `/order status`, and close them; claims, completions, closures and ratings
are counted per staff member. Admins pick the staff role and channels, post the
order panel, block users who should not order, and publish reviews to a channel.

The bot needs **Manage Channels**, **Manage Roles** and the **Message Content**
intent (for transcripts). Transcripts are posted to the logs channel and kept in
`<DATA_PATH>/order-transcripts/`. A closed channel is deleted only after its
transcript was saved; `delete_after:0` keeps it.

## Command reference (selection)

**Moderation:** `/kick` `/ban` `/unban` `/softban` `/timeout` `/untimeout`
`/mute` `/unmute` `/warn` `/clear` `/slowmode` `/lock` `/unlock` `/lockdown`
`/nick` `/role` `/jail` `/unjail` `/note` `/notes` `/case` `/filter` `/altcheck`

**Utility:** `/help` `/info ping` `/info server` `/info user` `/rank` `/leaderboard`
`/tools reminder` `/info avatar` `/info members` `/tools say` `/tools announce` `/ticket` `/tools tags`
`/suggest` `/afk` `/crypto price` `/tools mcstatus` `/tools links` `/tools backup`

**Economy:** `/economy balance|daily|work|pay|bank|shop|market|rob|heist`
(the old names still work with the text prefix, e.g. `!daily`)

**Orders:** `/order setup|panel|info|status|close|review|stats` and
`/order blacklist add|remove|list`

**Fun:** `/poll` `/8ball` `/dice` `/coinflip` `/rps` `/tictactoe` `/connect4`
`/trivia` `/giveaway` `/quest`

Run `/help` in your server for the full, always-up-to-date list with descriptions.

## What's not done yet

A few things still on the list:

- Dashboard analytics graphs (the data is collected, the charts are partial)
- No music module yet (would need a Lavalink node to be useful)
- More languages beyond the current nine (English, Slovak, Czech, German, Polish, Russian, Spanish, Japanese, Turkish)

Bug reports and feature requests are welcome on [GitHub Issues](https://github.com/Yamiru/Vorqul-DS-BOT/issues).

## License

Vorqul DS BOT is proprietary software. The full terms are in
[`LICENSE`](LICENSE). The short version:

- You can run it on your own Discord servers for free and read the code.
- You can configure it (`.env`, `config.json`, translation files, dashboard
  settings) and write your own plugins.
- You can't change the code, copy it into other projects, or pass it on to
  anyone, for free or for money.
- You can't run it as a hosting service for other people.
- You can't remove the author credit, the Vorqul DS BOT name or the vorqul.com
  link.
- You can't feed the code to AI tools to train on it or to recreate it.

The dashboard design is based on a purchased template. It is used under the
terms of its own license and is not covered by the Vorqul DS BOT license, so it
may not be extracted, resold or redistributed on its own.

The fonts in `assets/fonts/` (Noto Sans and Noto Sans JP) are not part of the
Vorqul DS BOT license. They are under the SIL Open Font License 1.1, and their
license texts sit next to them. Don't sell the font files on their own.

Need white-label, resale or hosting rights? Get in touch through
[yamiru.com](https://yamiru.com) and we can agree on something in writing.

**Why not open source?** Open-source licenses, MIT included, let anyone change
and redistribute the code. I'd like the bot to stay free to run while the code
itself stays mine and stays intact.

## Links
- Tutorials: [https://github.com/Yamiru/Vorqul-DS-BOT/wiki](https://github.com/Yamiru/Vorqul-DS-BOT/wiki)
- Repository: [https://github.com/Yamiru/Vorqul-DS-BOT](https://github.com/Yamiru/Vorqul-DS-BOT)
- Issues: [https://github.com/Yamiru/Vorqul-DS-BOT/issues](https://github.com/Yamiru/Vorqul-DS-BOT/issues)
- Author: [https://yamiru.com](https://yamiru.com)
