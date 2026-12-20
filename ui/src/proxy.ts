import type { NextRequest } from 'next/server';
import { ds } from '@/lib/ds';

const isProtected = (pathname: string) =>
  pathname === '/home' || pathname.startsWith('/home/') || pathname === '/admin' || pathname.startsWith('/admin/');

/** Keeps the access token fresh; signed-out visits to the home go to the landing page. */
export default function proxy(request: NextRequest) {
  return ds.proxy(request, { isProtected, whenSignedOut: '/' });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
