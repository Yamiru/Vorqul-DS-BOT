# server_stats

Live Server Stats counter channels for Discord. Automatically renames selected
voice or text channels on a schedule to show live member counts, online users,
voice users, bots, boosts, channels, or roles.

The bot also has built-in Channel stats (the **Channel stats** tab in the dashboard),
which does a similar job without a plugin. Use one or the other for the same
channels, not both.

Part of [Vorqul DS BOT](https://vorqul.com). Enabled by default: set
`"enabled": false` in `manifest.json` (or toggle it in the dashboard) to turn it off.

## Setting it up in the dashboard

Open **Settings > Plugins > server_stats > Server settings** and add one or more
counter channels:

- **Metric**: `members`, `online`, `voice`, `boosts`, `humans`, `bots`, `boostTier`, `channels`, or `roles`
- **Target channel**: voice or text channel to rename (voice channels recommended)
- **Channel name template**: fully customizable text and emojis, e.g. `👥 Members: {count}`
- **Update every (minutes)**: minimum 5 minutes (Discord rate-limits channel renames to 2 per 10 minutes)

## Supported placeholders

- `{count}` - value of the selected metric
- `{total}` - total members
- `{humans}` - human members (excluding bots)
- `{bots}` - bot accounts
- `{online}` - online, idle, and DND members
- `{voice}` - members currently connected to voice channels
- `{boosts}` - server boost count
- `{boostTier}` - server boost level (0-3)
- `{channels}` - total channels
- `{roles}` - total roles

## Command

| Command | What it does |
| --- | --- |
| `/serverstats [refresh]` | Shows current live stats for the server and optionally forces an immediate counter refresh (requires Manage Server). |

## Permissions

The bot needs **Manage Channels** (and **View Channel**) in each counter channel.
