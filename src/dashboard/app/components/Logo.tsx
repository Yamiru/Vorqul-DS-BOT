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

export default function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="logo-mark"
      aria-label="Vorqul logo"
      role="img"
    >
      <rect x="2" y="2" width="60" height="60" rx="12" fill="var(--accent)" />
      <path d="M16 18 L32 46 L48 18" stroke="#fff"strokeWidth="6" strokeLinecap="square" strokeLinejoin="miter" fill="none" />
    </svg>
  );
}
