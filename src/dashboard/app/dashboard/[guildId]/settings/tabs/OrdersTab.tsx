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

import { useEffect, useState } from 'react';
import EmojiPicker from '../../../../components/EmojiPicker';
import MessageDesigner, { ImportDefaults } from '../../../../components/MessageDesigner';
import type { SettingsTabProps } from './types';
import SupportCard from './SupportCard';
import { useT } from '../../../../components/LanguageProvider';
import Icon from '../../../../components/Icon';
import { ORDER_FORM_DEFAULTS, ORDER_FORM_KEYS, ORDER_PANEL, ORDER_REVIEW_DEFAULTS, ORDER_STATUSES, stars } from '@shared/orders';

const FLOW = ['customer', 'staff', 'admin'] as const;
const STATUS_KEYS = Object.keys(ORDER_STATUSES) as (keyof typeof ORDER_STATUSES)[];

export default function OrdersTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { btnDanger, btnPrimary, btnSecondary, cardStyle, categories, deployPanel, guildId, inputStyle, labelStyle, roles, settings, textChannels, updateSettings } = ctx;
  const [data, setData] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const [panel, setPanel] = useState({ channel: '' });
  const [sending, setSending] = useState(false);
  const [blocked, setBlocked] = useState({ userId: '', reason: '' });

  const orders = settings.orders || {};
  const on = !!orders.enabled && settings.modules?.orders?.enabled !== false;
  const blacklist: any[] = Array.isArray(orders.blacklist) ? orders.blacklist : [];
  const staffIds: string[] = [...new Set<string>([...(Array.isArray(orders.staffRoleIds) ? orders.staffRoleIds : []), ...(orders.staffRoleId ? [orders.staffRoleId] : [])])];
  const setStaff = (ids: string[]) => {
    updateSettings('orders.staffRoleIds', ids.slice(0, 10));
    if (orders.staffRoleId) updateSettings('orders.staffRoleId', '');
  };

  useEffect(() => {
    fetch(`/api/guilds/${guildId}/orders`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setData)
      .catch(() => setFailed(true));
  }, [guildId]);

  const toggle = () => {
    updateSettings('orders.enabled', !on);
    updateSettings('modules.orders.enabled', !on);
  };

  const send = async () => {
    if (sending || !panel.channel) return;
    setSending(true);
    try {
      const saved = await fetch(`/api/guilds/${guildId}/settings`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...settings, channelScopes: undefined }),
      }).catch(() => null);
      if (!saved?.ok) { alert(t('sx.settings.saveError')); return; }
      await deployPanel(t('dash2.orders.panelName'), 'orders/deploy', panel);
    } finally {
      setSending(false);
    }
  };

  const block = () => {
    const userId = blocked.userId.trim();
    if (!/^\d{15,25}$/.test(userId)) return;
    updateSettings('orders.blacklist', [
      ...blacklist.filter((e) => e.userId !== userId),
      { userId, reason: blocked.reason.trim() || t('dash2.orders.noReason'), by: '', at: new Date().toISOString() },
    ]);
    setBlocked({ userId: '', reason: '' });
  };

  const title = (key: string) => <h3 style={{ color: 'var(--text)', fontSize: '18px', marginBottom: '6px' }}>{t(key)}</h3>;
  const hint = (key: string) => <p style={{ color: 'var(--text-soft)', fontSize: '13px', marginBottom: '14px' }}>{t(key)}</p>;
  const select = (field: string, label: string, help: string, list: any[], prefix: string, empty: string) => (
    <div>
      <label style={labelStyle} htmlFor={`orders-${field}`}>{t(label)}</label>
      <select id={`orders-${field}`} value={orders[field] || ''} onChange={(e) => updateSettings(`orders.${field}`, e.target.value)} style={inputStyle}>
        <option value="">{t(empty)}</option>
        {list.map((x) => <option key={x.id} value={x.id}>{prefix}{x.name}</option>)}
      </select>
      <p style={{ color: 'var(--muted)', fontSize: '12px', marginTop: '4px' }}>{t(help)}</p>
    </div>
  );
  const number = (field: string, label: string, help: string, fallback: number, min: number, max: number) => (
    <div>
      <label style={labelStyle} htmlFor={`orders-${field}`}>{t(label)}</label>
      <input id={`orders-${field}`} type="number" min={min} max={max} value={orders[field] ?? fallback} onChange={(e) => updateSettings(`orders.${field}`, e.target.value === '' ? fallback : Number(e.target.value))} style={inputStyle} />
      <p style={{ color: 'var(--muted)', fontSize: '12px', marginTop: '4px' }}>{t(help)}</p>
    </div>
  );
  const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' };

  return (
    <div>
      <div style={cardStyle}>
        {title('dash2.orders.aboutTitle')}
        {hint('dash2.orders.about')}
        <div style={grid}>
          {FLOW.map((who) => (
            <div key={who}>
              <h4 style={{ color: 'var(--text)', fontSize: '14px', marginBottom: '6px' }}>{t(`dash2.orders.${who}Title`)}</h4>
              <p style={{ color: 'var(--muted)', fontSize: '13px', lineHeight: 1.7 }}>{t(`dash2.orders.${who}Text`)}</p>
            </div>
          ))}
        </div>
      </div>

      <div style={cardStyle}>
        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', cursor: 'pointer', marginBottom: '16px' }}>
          <h3 style={{ color: 'var(--text)', fontSize: '18px' }}>{t('dash2.orders.enable')}</h3>
          <input type="checkbox" checked={on} onChange={toggle} style={{ width: '22px', height: '22px' }} />
        </label>
        <div style={grid}>
          <div>
            <label style={labelStyle} htmlFor="orders-staffRoleIds">{t('dash2.orders.staffRole')}</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
              {staffIds.map((id) => (
                <button key={id} type="button" onClick={() => setStaff(staffIds.filter((x) => x !== id))} style={btnSecondary} title={t('dash2.orders.removeRole')}>
                  @{roles.find((r: any) => r.id === id)?.name || id} <Icon name="close" size={12} style={{ verticalAlign: '-2px' }} />
                </button>
              ))}
            </div>
            <select id="orders-staffRoleIds" value="" onChange={(e) => e.target.value && setStaff([...staffIds, e.target.value])} style={inputStyle}>
              <option value="">{t('dash2.orders.addRole')}</option>
              {roles.filter((r: any) => !staffIds.includes(r.id)).map((r: any) => <option key={r.id} value={r.id}>@{r.name}</option>)}
            </select>
            <p style={{ color: 'var(--muted)', fontSize: '12px', marginTop: '4px' }}>{t('dash2.orders.staffRoleHint')}</p>
          </div>
          {select('logChannelId', 'dash2.orders.logChannel', 'dash2.orders.logChannelHint', textChannels, '#', 'tabsB.common.select')}
          {select('categoryId', 'dash2.orders.category', 'dash2.orders.categoryHint', categories, '', 'tabsB.common.none')}
          {select('reviewChannelId', 'dash2.orders.reviewChannel', 'dash2.orders.reviewChannelHint', textChannels, '#', 'tabsB.common.none')}
          {number('deleteAfterSeconds', 'dash2.orders.deleteAfter', 'dash2.orders.deleteAfterHint', 15, 0, 3600)}
          {number('transcriptLimit', 'dash2.orders.transcript', 'dash2.orders.transcriptHint', 500, 100, 1000)}
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text)', fontSize: '14px', marginTop: '14px' }}>
          <input type="checkbox" checked={orders.payments === true} onChange={(e) => updateSettings('orders.payments', e.target.checked)} />
          {t('dash2.support.payments')}
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text)', fontSize: '14px', marginTop: '10px', cursor: 'pointer' }}>
          <input type="checkbox" checked={!!settings.publicPages?.transcripts} onChange={() => updateSettings('publicPages.transcripts', !settings.publicPages?.transcripts)} style={{ accentColor: 'var(--accent)' }} />
          {t('extras.public.transcripts')}
        </label>
      </div>

      <SupportCard ctx={ctx} kind="orders" />

      <div style={cardStyle}>
        {title('dash2.orders.panelTitle')}
        {hint('dash2.orders.panelHint')}
        <div style={{ display: 'grid', gap: '12px' }}>
          <select aria-label={t('dash2.orders.panelChannel')} value={panel.channel} onChange={(e) => setPanel({ ...panel, channel: e.target.value })} style={inputStyle}>
            <option value="">{t('dash2.orders.panelChannel')}</option>
            {textChannels.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}
          </select>
          <MessageDesigner ctx={ctx} path="orders.design" value={settings.orders?.design} base={{ title: ORDER_PANEL.title, description: ORDER_PANEL.description, color: 0x14707a, fields: ORDER_PANEL.fields, button: ORDER_PANEL.button.label }} />
          <div><button type="button" onClick={send} disabled={sending || !panel.channel} style={btnPrimary}>{t('dash2.orders.post')}</button></div>
        </div>
      </div>

      <div style={cardStyle}>
        {title('dash2.orders.formTitle')}
        {hint('dash2.orders.formHint')}
        <div style={{ display: 'grid', gap: '16px' }}>
          <ImportDefaults style={btnSecondary} dirty={!!orders.form} onImport={() => updateSettings('orders.form', ORDER_FORM_DEFAULTS)} />
          <div>
            <label style={labelStyle}>{t('dash2.orders.formModal')}</label>
            <input maxLength={45} placeholder={ORDER_FORM_DEFAULTS.title} value={orders.form?.title ?? ''} onChange={(e) => updateSettings('orders.form.title', e.target.value)} style={inputStyle} />
          </div>
          {ORDER_FORM_KEYS.map((key) => {
            const base = ORDER_FORM_DEFAULTS.fields[key];
            const saved = orders.form?.fields?.[key] || {};
            const path = `orders.form.fields.${key}`;
            return (
              <div key={key} style={{ borderTop: '1px solid var(--border)', paddingTop: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <h4 style={{ color: 'var(--text)', fontSize: '14px' }}>{t(`dash2.orders.field.${key}`)}</h4>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-soft)', fontSize: '13px' }}>
                    <input type="checkbox" checked={typeof saved.required === 'boolean' ? saved.required : base.required} onChange={(e) => updateSettings(`${path}.required`, e.target.checked)} />
                    {t('dash2.orders.fieldRequired')}
                  </label>
                </div>
                <div style={grid}>
                  <div><label style={labelStyle}>{t('dash2.orders.fieldLabel')}</label>
                    <input maxLength={45} placeholder={base.label} value={saved.label ?? ''} onChange={(e) => updateSettings(`${path}.label`, e.target.value)} style={inputStyle} /></div>
                  <div><label style={labelStyle}>{t('dash2.orders.fieldHint')}</label>
                    <input maxLength={100} placeholder={base.placeholder} value={saved.placeholder ?? ''} onChange={(e) => updateSettings(`${path}.placeholder`, e.target.value)} style={inputStyle} /></div>
                  <div><label style={labelStyle}>{t('dash2.orders.fieldPrefill')}</label>
                    <input maxLength={base.max} value={saved.prefill ?? ''} onChange={(e) => updateSettings(`${path}.prefill`, e.target.value)} style={inputStyle} /></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={cardStyle}>
        {title('dash2.orders.reviewTitle')}
        {hint('dash2.orders.reviewHint')}
        <div style={{ display: 'grid', gap: '12px' }}>
          <ImportDefaults style={btnSecondary} dirty={!!orders.review} onImport={() => updateSettings('orders.review', { ...orders.review, ...ORDER_REVIEW_DEFAULTS })} />
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text)', fontSize: '14px' }}>
            <input type="checkbox" checked={orders.review?.inChannel !== false} onChange={(e) => updateSettings('orders.review.inChannel', e.target.checked)} />
            {t('dash2.orders.reviewInChannel')}
          </label>
          <div><label style={labelStyle}>{t('dash2.orders.reviewPrompt')}</label>
            <input maxLength={500} placeholder={ORDER_REVIEW_DEFAULTS.prompt} value={orders.review?.prompt ?? ''} onChange={(e) => updateSettings('orders.review.prompt', e.target.value)} style={inputStyle} disabled={orders.review?.inChannel === false} /></div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text)', fontSize: '14px' }}>
            <input type="checkbox" checked={orders.review?.inDm !== false} onChange={(e) => updateSettings('orders.review.inDm', e.target.checked)} />
            {t('dash2.orders.reviewInDm')}
          </label>
          <div><label style={labelStyle}>{t('dash2.orders.reviewDmPrompt')}</label>
            <input maxLength={500} placeholder={ORDER_REVIEW_DEFAULTS.dmPrompt} value={orders.review?.dmPrompt ?? ''} onChange={(e) => updateSettings('orders.review.dmPrompt', e.target.value)} style={inputStyle} disabled={orders.review?.inDm === false} />
            <p style={{ color: 'var(--muted)', fontSize: '12px', marginTop: '4px' }}>{t('dash2.orders.reviewVars')}</p></div>
          <div><label style={labelStyle}>{t('dash2.orders.reviewComment')}</label>
            <input maxLength={45} placeholder={ORDER_REVIEW_DEFAULTS.commentLabel} value={orders.review?.commentLabel ?? ''} onChange={(e) => updateSettings('orders.review.commentLabel', e.target.value)} style={inputStyle} /></div>
          {ORDER_REVIEW_DEFAULTS.buttons.map((base, i) => {
            const saved = orders.review?.buttons?.[i] || {};
            const setButton = (patch: Record<string, string>) => {
              const list = ORDER_REVIEW_DEFAULTS.buttons.map((_, idx) => ({ ...(orders.review?.buttons?.[idx] || {}) }));
              list[i] = { ...list[i], ...patch };
              updateSettings('orders.review.buttons', list);
            };
            return (
              <div key={i} style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ color: 'var(--muted)', fontSize: '13px', width: '70px' }}>{t('dash2.orders.reviewButton', { n: i + 1 })}</span>
                <EmojiPicker guildId={guildId} value={saved.emoji || ''} onChange={(emoji) => setButton({ emoji })} />
                <input maxLength={80} placeholder={base.label} value={saved.label ?? ''} onChange={(e) => setButton({ label: e.target.value })} style={{ ...inputStyle, width: '180px' }} />
              </div>
            );
          })}
        </div>
      </div>

      <div style={cardStyle}>
        {title('dash2.orders.listTitle')}
        {failed && <p style={{ color: 'var(--danger)' }}>{t('dash2.orders.loadFailed')}</p>}
        {data && (
          <>
            <p style={{ color: 'var(--text-soft)', fontSize: '14px', marginBottom: '12px' }}>
              {t('dash2.orders.summary', { total: data.total, open: data.open, rating: data.reviewCount ? `${data.rating.toFixed(1)}/5 (${data.reviewCount})` : '-' })}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '14px' }}>
              {STATUS_KEYS.map((key) => (
                <span key={key} style={{ border: '1px solid var(--border)', padding: '4px 10px', fontSize: '13px', color: 'var(--text)' }}>
                  {ORDER_STATUSES[key].emoji} {t(`dash2.orders.status.${key}`)}: {data.counts[key] || 0}
                </span>
              ))}
            </div>
            {data.orders.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>{t('dash2.orders.empty')}</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ textAlign: 'left', color: 'var(--muted)' }}>
                      {['number', 'service', 'customer', 'assigned', 'statusCol', 'budget'].map((c) => <th key={c} style={{ padding: '8px', borderBottom: '1px solid var(--border)', fontWeight: 500 }}>{t(`dash2.orders.col.${c}`)}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {data.orders.map((o: any) => (
                      <tr key={o.number} style={{ color: 'var(--text)' }}>
                        {[`#${o.number}`, o.service, o.customer, o.staff || '-', `${ORDER_STATUSES[o.status as keyof typeof ORDER_STATUSES]?.emoji || ''} ${t(`dash2.orders.status.${o.status}`)}`, o.budget || '-'].map((v, i) => (
                          <td key={i} style={{ padding: '8px', borderBottom: '1px solid var(--border)', maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {data && data.staff.length > 0 && (
        <div style={cardStyle}>
          {title('dash2.orders.staffStats')}
          {data.staff.map((s: any) => (
            <p key={s.id} style={{ color: 'var(--text)', fontSize: '14px', padding: '4px 0' }}>
              {s.name}: {t('dash2.orders.staffLine', { claimed: s.claimed, completed: s.completed, closed: s.closed, rating: s.reviews ? `${s.rating.toFixed(1)}/5` : '-' })}
            </p>
          ))}
        </div>
      )}

      {data && data.reviews.length > 0 && (
        <div style={cardStyle}>
          {title('dash2.orders.reviews')}
          {data.reviews.map((r: any) => (
            <p key={r.number} style={{ color: 'var(--text-soft)', fontSize: '14px', padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
              <span style={{ color: 'var(--warn)' }}>{stars(r.rating)}</span> #{r.number}, {r.customer}: {r.comment}
            </p>
          ))}
        </div>
      )}

      <div style={cardStyle}>
        {title('dash2.orders.blacklist')}
        {hint('dash2.orders.blacklistHint')}
        {blacklist.map((e) => (
          <div key={e.userId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '6px 0' }}>
            <span style={{ color: 'var(--text)', fontSize: '14px' }}>{e.userId}: {e.reason}</span>
            <button type="button" onClick={() => updateSettings('orders.blacklist', blacklist.filter((x) => x.userId !== e.userId))} style={btnDanger}>{t('dash2.orders.unblock')}</button>
          </div>
        ))}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
          <input aria-label={t('dash2.orders.userId')} placeholder={t('dash2.orders.userId')} inputMode="numeric" value={blocked.userId} onChange={(e) => setBlocked({ ...blocked, userId: e.target.value })} style={{ ...inputStyle, maxWidth: '240px' }} />
          <input aria-label={t('dash2.orders.reason')} placeholder={t('dash2.orders.reason')} maxLength={500} value={blocked.reason} onChange={(e) => setBlocked({ ...blocked, reason: e.target.value })} style={{ ...inputStyle, maxWidth: '300px' }} />
          <button type="button" onClick={block} style={btnSecondary}>{t('dash2.orders.block')}</button>
        </div>
      </div>
    </div>
  );
}
