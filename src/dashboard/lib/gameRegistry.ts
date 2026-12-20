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

export type { GameSetting, GameDefinition } from '../../shared/gameRegistry';
export {
  GAMES,
  COMMAND_TO_GAME,
  getGame,
  gameScopeKey,
  isGameEnabled,
  getGameSetting,
  resolveGameScopeFeature,
} from '../../shared/gameRegistry';
