import { ReactNode } from 'react';

// Same as the society pages: the page loads its data in the browser, so it is cached
// after the first visit rather than rendered on the server for every click.
export function generateStaticParams() { return []; }
export const dynamicParams = true;

export default function Layout({ children }: { children: ReactNode }) { return <>{children}</>; }
