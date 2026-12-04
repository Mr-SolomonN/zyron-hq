// Sends Web Push notifications for Zyron HQ.
//  - Database Webhook on public.messages INSERT  -> new message / @tag / important post
//  - POST {"type":"daily"} from pg_cron           -> "Let's make some money"
// Deploy: supabase functions deploy send-push --no-verify-jwt   (see README)
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const SECRET = Deno.env.get('HQ_PUSH_SECRET') ?? '';
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

Deno.serve(async (req) => {
  if (req.method !== 'POST' || !SECRET || req.headers.get('x-hq-secret') !== SECRET) return new Response('Forbidden', { status: 403 });
  const body = await req.json().catch(() => ({}));
  const { data: profs } = await db.from('profiles').select('id, display_name');
  const nameOf = (id: string) => profs?.find((p) => p.id === id)?.display_name ?? 'Someone';

  let skipUser: string | null = null;
  let make: (userId: string) => Record<string, unknown>;

  if (body.type === 'daily') {
    make = () => ({ title: 'Zyron HQ', body: "Let's make some money", tag: 'zyron-daily', view: 'board' });
  } else if (body.type === 'INSERT' && body.table === 'messages' && body.record) {
    const m = body.record;
    const who = nameOf(m.user_id);
    const text = String(m.body || 'Sent a voice note or file').slice(0, 140);
    const important = m.channel === 'important';
    skipUser = m.user_id;
    make = (uid) => {
      const me = nameOf(uid).toLowerCase();
      const tagged = !!m.body && String(m.body).toLowerCase().includes('@' + me);
      return {
        title: important ? `Important from ${who}` : tagged ? `${who} tagged you in #${m.channel}` : `${who} · #${m.channel}`,
        body: text, tag: `msg-${m.id}`, view: 'chat', channel: important ? 'general' : m.channel, important,
      };
    };
  } else return new Response('ignored');

  const { data: subs } = await db.from('push_subscriptions').select('*');
  await Promise.allSettled((subs ?? []).filter((s) => s.user_id !== skipUser).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(make(s.user_id)));
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from('push_subscriptions').delete().eq('id', s.id);
    }
  }));
  return new Response('ok');
});
