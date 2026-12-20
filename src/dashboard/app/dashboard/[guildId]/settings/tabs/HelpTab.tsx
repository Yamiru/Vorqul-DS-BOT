'use client';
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

import type { SettingsTabProps } from './types';
import { useT } from '../../../../components/LanguageProvider';
import catalog from '@shared/commandCatalog.json';

// Generated from the real commands by tests/commandCatalog.test.ts, so a command can't be missing here.
type CatalogEntry = { name: string; category: string; description: string; subs: string[] };
const CATALOG = catalog as CatalogEntry[];

const GROUP_ORDER: Array<{ id: string; titleKey: string; has: (c: CatalogEntry) => boolean }> = [
  { id: 'moderation', titleKey: 'tabsB.help.group.moderation', has: (c) => c.category === 'moderation' },
  { id: 'administration', titleKey: 'tabsB.help.group.administration', has: (c) => c.category === 'admin' },
  { id: 'voice', titleKey: 'tabsB.help.group.voice', has: (c) => c.category === 'voice' },
  { id: 'economy', titleKey: 'tabsB.help.group.economy', has: (c) => c.category === 'economy' },
  { id: 'fun', titleKey: 'tabsB.help.group.fun', has: (c) => c.category === 'fun' },
  { id: 'utility', titleKey: 'tabsB.help.group.utility', has: (c) => c.category === 'utility' },
];

const COMMAND_GROUPS = GROUP_ORDER.map((g) => ({
  titleKey: g.titleKey,
  commands: CATALOG.filter(g.has),
}));

export default function HelpTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { cardStyle } = ctx;

  const total = COMMAND_GROUPS.reduce((sum, group) => sum + group.commands.length, 0);
  // A translated description when the locale files have one, otherwise the command's own English text.
  const describe = (entry: CatalogEntry) => {
    for (const key of [`tabsB.help.cmd.${entry.name}`, `help.${entry.name}`]) {
      const text = t(key);
      if (text !== key) return text;
    }
    return entry.description;
  };

  return (
    <>
      <div style={cardStyle}>
        <h3 style={{ color: 'var(--text)', marginBottom: '8px', fontWeight: '600' }}>{t('tabsB.help.title')}</h3>
        <p style={{ color: 'var(--muted)', fontSize: '13px' }}>
          {t('tabsB.help.intro', { total })}
        </p>
      </div>

      {COMMAND_GROUPS.map(group => (
        <div key={group.titleKey} style={cardStyle}>
          <h3 style={{ color: 'var(--text)', marginBottom: '12px', fontWeight: '600' }}>{t(group.titleKey)}</h3>
          <div style={{ display: 'grid', gap: '6px' }}>
            {group.commands.map(entry => (
              <div
                key={entry.name}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '160px 1fr',
                  gap: '10px',
                  padding: '8px 10px',
                  backgroundColor: 'var(--bg)',
                  borderRadius: '6px',
                  alignItems: 'baseline',
                }}
              >
                <code style={{ color: 'var(--warn)', fontSize: '13px' }}>/{entry.name}</code>
                <div>
                  <div style={{ color: 'var(--text)', fontSize: '13px' }}>{describe(entry)}</div>
                  {entry.subs.length > 0 && (
                    <div style={{ color: 'var(--muted)', fontSize: '11px', marginTop: '2px' }}>
                      {entry.subs.join(' · ')}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
