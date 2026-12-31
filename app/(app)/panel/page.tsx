import { notFound } from 'next/navigation';
import { COUPLE, USER_EMAIL_MAP } from '@/lib/constants';
import { createClient } from '@/lib/supabase/server';
import { Panel } from '@/modules/panel/components/Panel';
import './panel.css';

/** Para cualquier otra cuenta, esta página no existe. Sin loading.tsx: delataría que sí. */
export default async function PanelPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (USER_EMAIL_MAP[user?.email ?? ''] !== COUPLE.name2) notFound();
  return <div id="page-panel" className="page active"><Panel /></div>;
}
