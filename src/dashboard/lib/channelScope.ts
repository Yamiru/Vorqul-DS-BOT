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

export type {
  ScopeMode,
  ChannelScope,
  ChannelScopeMap,
  FeatureDefinition,
} from '../../shared/channelScopeRegistry';
export {
  GLOBAL_SCOPE_KEY,
  COMMANDS_SCOPE_KEY,
  DEFAULT_SCOPE,
  FEATURE_GROUPS,
  FEATURES,
  FEATURE_KEYS,
  getFeatureDefinition,
  normalizeScope,
  sanitizeScopeMap,
} from '../../shared/channelScopeRegistry';
export { moduleEnabled } from '../../shared/settingsSchema';

import type { ChannelScope } from '../../shared/channelScopeRegistry';

export function describeScope(
  scope: ChannelScope,
  nameOf: (id: string) => string,
  t: (key: string) => string
): string {
  if (scope.mode === 'all') return t('scope.all');
  const list = scope.channels.map(nameOf).join(', ');
  return (scope.mode === 'only' ? t('scope.onlyPrefix') : t('scope.exceptPrefix')) + list;
}
