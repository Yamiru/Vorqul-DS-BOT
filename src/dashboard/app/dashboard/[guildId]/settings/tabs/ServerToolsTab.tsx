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

import { useEffect, useState } from 'react';
import type { SettingsTabProps } from './types';
import { useT } from '../../../../components/LanguageProvider';

// Join guard, question of the day, role persistence and level roles live in their own tables,
// so each block loads and saves through /api/guilds/<id>/features/<kind>.
type Kind = 'joinguard' | 'qotd' | 'persist' | 'levelroles' | 'forum';

export default function ServerToolsTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { cardStyle, inputStyle, labelStyle, btnPrimary, guildId, textChannels, roles } = ctx;
  const [data, setData] = useState<Record<string, any>>({});
  const [msg, setMsg] = useState<Record<string, string>>({});

  useEffect(() => {
    (['joinguard', 'qotd', 'persist', 'levelroles', 'forum'] as Kind[]).forEach(async (kind) => {
      try {
        const res = await fetch(`/api/guilds/${guildId}/features/${kind}`);
        if (res.ok) {
          const json = await res.json();
          setData((d) => ({ ...d, [kind]: json }));
        }
      } catch {
        /* the block simply stays empty */
      }
    });
  }, [guildId]);

  const patch = (kind: Kind, change: Record<string, unknown>) =>
    setData((d) => ({ ...d, [kind]: { ...d[kind], ...change } }));
  const save = async (kind: Kind) => {
    setMsg((m) => ({ ...m, [kind]: '' }));
    const res = await fetch(`/api/guilds/${guildId}/features/${kind}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data[kind])
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      setData((d) => ({ ...d, [kind]: json }));
      setMsg((m) => ({ ...m, [kind]: t('tabsB.tools.saved') }));
    } else {
      setMsg((m) => ({ ...m, [kind]: json.error || t('tabsB.tools.failed') }));
    }
  };

  const check = (kind: Kind, field: string, label: string) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text)', fontSize: '13px' }}>
      <input
        type="checkbox"
        checked={Boolean(data[kind]?.[field])}
        onChange={() => patch(kind, { [field]: !data[kind]?.[field] })}
        style={{ accentColor: 'var(--accent)' }}
      />
      {label}
    </label>
  );
  const channel = (kind: Kind, field: string) => (
    <select
      value={data[kind]?.[field] || ''}
      onChange={(e) => patch(kind, { [field]: e.target.value })}
      style={inputStyle}
    >
      <option value="">{t('tabsA.common.none')}</option>
      {textChannels.map((c: any) => (
        <option key={c.id} value={c.id}>
          #{c.name}
        </option>
      ))}
    </select>
  );
  const footer = (kind: Kind) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '14px' }}>
      <button onClick={() => save(kind)} style={btnPrimary}>
        {t('tabsB.tools.save')}
      </button>
      {msg[kind] && <span style={{ color: 'var(--muted)', fontSize: '12px' }}>{msg[kind]}</span>}
    </div>
  );
  const title = (key: string, intro: string) => (
    <>
      <h3 style={{ color: 'var(--text)', fontWeight: '600', marginBottom: '8px' }}>{t(key)}</h3>
      <p style={{ color: 'var(--muted)', fontSize: '12px', marginBottom: '16px' }}>{t(intro)}</p>
    </>
  );

  const jg = data.joinguard;
  const qo = data.qotd;
  const lr = data.levelroles;
  const fo = data.forum;
  const forums = (ctx.channels || []).filter((c: any) => c.type === 15);
  const setRule = (i: number, change: Record<string, unknown>) =>
    patch('forum', { rules: fo.rules.map((r: any, j: number) => (j === i ? { ...r, ...change } : r)) });

  return (
    <>
      <div style={cardStyle}>
        {title('tabsB.tools.joinTitle', 'tabsB.tools.joinIntro')}
        {jg && (
          <div style={{ display: 'grid', gap: '12px' }}>
            {check('joinguard', 'enabled', t('tabsB.tools.enabled'))}
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
              <div>
                <label style={labelStyle}>{t('tabsB.tools.logChannel')}</label>
                {channel('joinguard', 'log_channel_id')}
              </div>
              <div>
                <label style={labelStyle}>{t('tabsB.tools.minAge')}</label>
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={jg.min_age_days}
                  onChange={(e) => patch('joinguard', { min_age_days: parseInt(e.target.value) || 0 })}
                  style={inputStyle}
                />
              </div>
            </div>
            {check('joinguard', 'require_avatar', t('tabsB.tools.requireAvatar'))}
          </div>
        )}
        {footer('joinguard')}
      </div>

      <div style={cardStyle}>
        {title('tabsB.tools.qotdTitle', 'tabsB.tools.qotdIntro')}
        {qo && (
          <div style={{ display: 'grid', gap: '12px' }}>
            {check('qotd', 'enabled', t('tabsB.tools.enabled'))}
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
              <div>
                <label style={labelStyle}>{t('tabsB.tools.channel')}</label>
                {channel('qotd', 'channel_id')}
              </div>
              <div>
                <label style={labelStyle}>{t('tabsB.tools.hour')}</label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={qo.hour}
                  onChange={(e) => patch('qotd', { hour: Math.min(23, Math.max(0, parseInt(e.target.value) || 0)) })}
                  style={inputStyle}
                />
              </div>
            </div>
            {check('qotd', 'create_thread', t('tabsB.tools.thread'))}
          </div>
        )}
        {footer('qotd')}
      </div>

      <div style={cardStyle}>
        {title('tabsB.tools.persistTitle', 'tabsB.tools.persistIntro')}
        {data.persist && check('persist', 'enabled', t('tabsB.tools.enabled'))}
        {footer('persist')}
      </div>

      <div style={cardStyle}>
        {title('tabsB.tools.lrTitle', 'tabsB.tools.lrIntro')}
        {lr && (
          <div style={{ display: 'grid', gap: '8px' }}>
            {lr.roles.map((row: any, i: number) => (
              <div
                key={i}
                style={{ display: 'grid', gridTemplateColumns: '90px 1fr auto auto', gap: '8px', alignItems: 'center' }}
              >
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={row.level}
                  style={inputStyle}
                  onChange={(e) =>
                    patch('levelroles', {
                      roles: lr.roles.map((r: any, j: number) =>
                        j === i ? { ...r, level: parseInt(e.target.value) || 1 } : r
                      )
                    })
                  }
                />
                <select
                  value={row.role_id}
                  style={inputStyle}
                  onChange={(e) =>
                    patch('levelroles', {
                      roles: lr.roles.map((r: any, j: number) => (j === i ? { ...r, role_id: e.target.value } : r))
                    })
                  }
                >
                  <option value="">{t('tabsA.common.none')}</option>
                  {roles.map((r: any) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <label
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text)', fontSize: '12px' }}
                >
                  <input
                    type="checkbox"
                    checked={row.remove_previous}
                    style={{ accentColor: 'var(--accent)' }}
                    onChange={() =>
                      patch('levelroles', {
                        roles: lr.roles.map((r: any, j: number) =>
                          j === i ? { ...r, remove_previous: !r.remove_previous } : r
                        )
                      })
                    }
                  />
                  {t('tabsB.tools.removePrevious')}
                </label>
                <button
                  onClick={() => patch('levelroles', { roles: lr.roles.filter((_: any, j: number) => j !== i) })}
                  style={{ ...btnPrimary, background: 'var(--danger)' }}
                >
                  ×
                </button>
              </div>
            ))}
            <div>
              <button
                onClick={() =>
                  patch('levelroles', {
                    roles: [
                      ...lr.roles,
                      { level: (lr.roles.at(-1)?.level || 0) + 5, role_id: '', remove_previous: false }
                    ]
                  })
                }
                style={btnPrimary}
              >
                {t('tabsB.tools.addRow')}
              </button>
            </div>
          </div>
        )}
        {footer('levelroles')}
      </div>

      <div style={cardStyle}>
        {title('tabsB.tools.forumTitle', 'tabsB.tools.forumIntro')}
        {fo && (
          <div style={{ display: 'grid', gap: '14px' }}>
            {fo.rules.map((rule: any, i: number) => (
              <div key={i} style={{ display: 'grid', gap: '8px', padding: '10px', border: '1px solid var(--border)', borderRadius: '8px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: '8px', alignItems: 'end' }}>
                  <div>
                    <label style={labelStyle}>{t('tabsB.tools.forumChannel')}</label>
                    <select value={rule.channel_id} style={inputStyle} onChange={(e) => setRule(i, { channel_id: e.target.value })}>
                      <option value="">{t('tabsA.common.none')}</option>
                      {forums.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>{t('tabsB.tools.staleDays')}</label>
                    <input type="number" min={0} max={365} value={rule.stale_days} style={inputStyle} onChange={(e) => setRule(i, { stale_days: Math.min(365, Math.max(0, parseInt(e.target.value) || 0)) })} />
                  </div>
                  <button onClick={() => patch('forum', { rules: fo.rules.filter((_: any, j: number) => j !== i) })} style={{ ...btnPrimary, background: 'var(--danger)' }}>×</button>
                </div>
                {rule.tags.map((tg: any, k: number) => (
                  <div key={k} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '8px' }}>
                    <input type="text" maxLength={50} value={tg.keyword} placeholder={t('tabsB.tools.keyword')} style={inputStyle}
                      onChange={(e) => setRule(i, { tags: rule.tags.map((x: any, m: number) => (m === k ? { ...x, keyword: e.target.value } : x)) })} />
                    <input type="text" maxLength={50} value={tg.tag} placeholder={t('tabsB.tools.tag')} style={inputStyle}
                      onChange={(e) => setRule(i, { tags: rule.tags.map((x: any, m: number) => (m === k ? { ...x, tag: e.target.value } : x)) })} />
                    <button onClick={() => setRule(i, { tags: rule.tags.filter((_: any, m: number) => m !== k) })} style={{ ...btnPrimary, background: 'var(--danger)' }}>×</button>
                  </div>
                ))}
                <div>
                  <button onClick={() => setRule(i, { tags: [...rule.tags, { keyword: '', tag: '' }] })} style={btnPrimary}>{t('tabsB.tools.addTag')}</button>
                </div>
              </div>
            ))}
            <div>
              <button onClick={() => patch('forum', { rules: [...fo.rules, { channel_id: '', stale_days: 0, tags: [] }] })} style={btnPrimary}>{t('tabsB.tools.addForum')}</button>
            </div>
          </div>
        )}
        {footer('forum')}
      </div>
    </>
  );
}
