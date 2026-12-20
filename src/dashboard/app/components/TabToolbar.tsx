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


import { useT } from './LanguageProvider';
import Icon from './Icon';

const iconBtn: React.CSSProperties = {
  width: '36px',
  height: '36px',
  minWidth: '36px',
  minHeight: '36px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: '6px',
  color: 'var(--text)',
  fontSize: '14px',
  cursor: 'pointer',
  flexShrink: 0,
  WebkitTapHighlightColor: 'transparent',
  touchAction: 'manipulation'
};

function clearDashboardCache() {
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {
    /* vorqul */
  }
  window.location.reload();
}

export function TabToolbar({ onRefresh, refreshing }: { onRefresh: () => void; refreshing?: boolean }) {
  const t = useT();
  return (
    <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
      <button type="button" onClick={onRefresh} disabled={refreshing} title={t('common.refreshHint')} style={{ ...iconBtn, opacity: refreshing ? 0.6 : 1 }}>
        <Icon name="refresh" size={16} />
      </button>
      <button type="button" onClick={clearDashboardCache} title={t('common.clearCacheHint')} style={iconBtn}>
        <Icon name="trash" size={16} />
      </button>
    </div>
  );
}
