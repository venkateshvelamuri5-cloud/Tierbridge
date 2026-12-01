import { ReactNode } from 'react';
import type { Metadata } from 'next';
import SocietyApp from '@/components/SocietyApp';
import { appShortName, societyNameFor } from '@/lib/appName';

// The society pages are drawn in the browser and fetch their data from Supabase there,
// so the page itself is the same for every visitor. Building each society's pages once
// and caching them lets the app prefetch every tab, so tapping a tab opens at once
// instead of waiting for the server each time.
export function generateStaticParams() { return []; }
export const dynamicParams = true;

// Home screen install: the society's own manifest and its name for iPhone,
// in the page's HTML so Android and iOS both see them before any script runs.
export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const slug = params.slug.toLowerCase();
  if (!/^[a-z0-9-]{1,64}$/.test(slug)) return {};
  const name = (await societyNameFor(slug)) || 'Tierbridge';
  return {
    manifest: `/${slug}/manifest.webmanifest`,
    appleWebApp: { capable: true, title: appShortName(name), statusBarStyle: 'default' },
    icons: { apple: '/icons/apple-touch-icon.png' },
  };
}

export default function SocietyLayout({ children, params }: { children: ReactNode; params: { slug: string } }) {
  return <SocietyApp slug={params.slug}>{children}</SocietyApp>;
}
