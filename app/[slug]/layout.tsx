import { ReactNode } from 'react';
import SocietyApp from '@/components/SocietyApp';

// The society pages are drawn in the browser and fetch their data from Supabase there,
// so the page itself is the same for every visitor. Building each society's pages once
// and caching them lets the app prefetch every tab, so tapping a tab opens at once
// instead of waiting for the server each time.
export function generateStaticParams() { return []; }
export const dynamicParams = true;

export default function SocietyLayout({ children, params }: { children: ReactNode; params: { slug: string } }) {
  return <SocietyApp slug={params.slug}>{children}</SocietyApp>;
}
