import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/config';

// One installable app per society: the home screen icon opens straight to
// that society's sign-in / dashboard, never the marketing home page.
export const revalidate = 3600;

async function societyName(slug: string): Promise<string | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/society_public`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json', 'Content-Profile': 'tb', 'Accept-Profile': 'tb' },
      body: JSON.stringify({ p_slug: slug }),
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const rows = await res.json();
    return rows?.[0]?.name || null;
  } catch {
    return null;
  }
}

export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  const slug = params.slug.toLowerCase();
  if (!/^[a-z0-9-]{1,64}$/.test(slug)) return new Response('Not found', { status: 404 });
  const name = (await societyName(slug)) || 'Tierbridge';
  const manifest = {
    id: `/${slug}`,
    name: name === 'Tierbridge' ? 'Tierbridge' : `${name} · Tierbridge`,
    short_name: name.length <= 12 ? name : 'Tierbridge',
    description: `Maintenance payments, expenses and notices for ${name}.`,
    start_url: `/${slug}?source=homescreen`,
    scope: `/${slug}`,
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#EEF3F6',
    theme_color: '#176475',
    lang: 'en-IN',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
