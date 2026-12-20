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

import { notFound } from 'next/navigation';
import { isSetupCheckBlocked } from '@/lib/setupCheck';
import SetupClient from './SetupClient';

export const dynamic = 'force-dynamic';

export default function SetupPage() {
  if (isSetupCheckBlocked()) {
    notFound();
  }
  return <SetupClient />;
}
