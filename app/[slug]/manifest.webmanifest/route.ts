import { appShortName, societyNameFor } from '@/lib/appName';

// One installable app per society, named after it: the home screen icon opens
// straight to that society's sign-in / dashboard, never the marketing home page.
export const revalidate = 3600;

export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  const slug = params.slug.toLowerCase();
  if (!/^[a-z0-9-]{1,64}$/.test(slug)) return new Response('Not found', { status: 404 });
  const found = await societyNameFor(slug);
  if (found === undefined) return new Response('Not found', { status: 404 });
  const name = found || 'Tierbridge';
  const manifest = {
    id: `/${slug}`,
    name,
    short_name: appShortName(name),
    description: `Maintenance payments, expenses and notices for ${name}, on Tierbridge.`,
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
    headers: { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': found ? 'public, max-age=3600' : 'no-store' },
  });
}
