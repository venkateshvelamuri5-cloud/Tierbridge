import { timingSafeEqual } from 'crypto';
import webpush from 'web-push';
import { SUPABASE_ANON_KEY, SUPABASE_URL, VAPID_PUBLIC_KEY } from '@/lib/config';

// Delivers payment alerts. Called only by the database (tb.push_send, through pg_net),
// which sends the admins' subscriptions and the message along with a shared secret.
// The VAPID private key lives only here, in Vercel's environment variables.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };

function sameSecret(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function POST(req: Request) {
  const secret = process.env.PUSH_HOOK_SECRET || '';
  const privateKey = process.env.VAPID_PRIVATE_KEY || '';
  if (!secret || !privateKey || !VAPID_PUBLIC_KEY) return Response.json({ error: 'Payment alerts are not configured' }, { status: 503 });
  if (!sameSecret(req.headers.get('x-tierbridge-secret') || '', secret)) return Response.json({ error: 'Forbidden' }, { status: 403 });

  let body: { subscriptions?: Sub[]; notification?: Record<string, string> };
  try { body = await req.json(); } catch { return Response.json({ error: 'Bad request' }, { status: 400 }); }
  const subs = (body.subscriptions || []).filter((s) => s?.endpoint?.startsWith('https://') && s.keys?.p256dh && s.keys?.auth).slice(0, 100);
  const n = body.notification || {};
  const payload = JSON.stringify({
    title: String(n.title || 'Tierbridge').slice(0, 120),
    body: String(n.body || '').slice(0, 300),
    url: /^\/(?![\/\\])/.test(String(n.url || '')) ? String(n.url) : '/',
    tag: String(n.tag || 'tierbridge').slice(0, 64),
  });

  // Push services want a contact: VAPID_SUBJECT if set, otherwise the site's own https address.
  const origin = new URL(req.url).origin;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || (origin.startsWith('https://') ? origin : 'mailto:admin@localhost'), VAPID_PUBLIC_KEY, privateKey);
  const gone: string[] = [];
  let sent = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification(s, payload, { TTL: 60 * 60 * 24, urgency: 'high' });
      sent++;
    } catch (e: any) {
      // 404/410: the phone dropped this subscription (app removed, alerts turned off in settings).
      if (e?.statusCode === 404 || e?.statusCode === 410) gone.push(s.endpoint);
      else console.error('push failed', e?.statusCode, e?.body || e?.message);
    }
  }));

  if (gone.length) {
    await fetch(`${SUPABASE_URL}/rest/v1/rpc/push_forget`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json', 'Content-Profile': 'tb' },
      body: JSON.stringify({ p_secret: secret, p_endpoints: gone }),
    }).catch((e) => console.error('push_forget failed', e));
  }
  return Response.json({ sent, removed: gone.length });
}
