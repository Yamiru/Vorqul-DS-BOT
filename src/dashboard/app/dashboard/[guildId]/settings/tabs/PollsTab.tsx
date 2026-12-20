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

import { useState } from 'react';
import { useT } from '../../../../components/LanguageProvider';
import type { SettingsTabProps } from './types';

export default function PollsTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { btnPrimary, cardStyle, guildId, inputStyle, labelStyle, textChannels } = ctx;
  const [channel, setChannel] = useState('');
  const [question, setQuestion] = useState('');
  const [answers, setAnswers] = useState('');
  const [hours, setHours] = useState(24);
  const [multiple, setMultiple] = useState(false);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  const send = async () => {
    setSending(true);
    setNote('');
    try {
      const res = await fetch(`/api/guilds/${guildId}/polls`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel, question, answers: answers.split('\n'), hours, multiple }),
      });
      const data = await res.json().catch(() => ({}));
      setNote(res.ok ? t('polls.sent') : data.error || t('polls.failed'));
    } catch {
      setNote(t('polls.failed'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ ...cardStyle, display: 'grid', gap: '12px' }}>
      <h3 style={{ color: 'var(--text)', fontWeight: 600 }}>{t('sx.settings.tab.polls')}</h3>
      <label style={labelStyle}>{t('polls.channel')}
        <select value={channel} onChange={(e) => setChannel(e.target.value)} style={inputStyle}>
          <option value="">{t('tabsB.common.select')}</option>
          {textChannels.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}
        </select>
      </label>
      <label style={labelStyle}>{t('polls.question')}
        <input type="text" maxLength={300} value={question} onChange={(e) => setQuestion(e.target.value)} style={inputStyle} />
      </label>
      <label style={labelStyle}>{t('polls.answers')}
        <textarea rows={5} value={answers} onChange={(e) => setAnswers(e.target.value)} style={inputStyle} />
      </label>
      <label style={labelStyle}>{t('polls.hours')}
        <input type="number" min={1} max={768} value={hours} onChange={(e) => setHours(Number(e.target.value))} style={inputStyle} />
      </label>
      <label style={{ display: 'flex', gap: '8px', alignItems: 'center', color: 'var(--text)' }}>
        <input type="checkbox" checked={multiple} onChange={(e) => setMultiple(e.target.checked)} />
        {t('polls.multiple')}
      </label>
      <div><button type="button" onClick={send} disabled={sending || !channel || !question} style={btnPrimary}>{t('dash2.orders.post')}</button></div>
      {note && <p role="status" style={{ color: 'var(--text-soft)', fontSize: '13px', margin: 0 }}>{note}</p>}
    </div>
  );
}
