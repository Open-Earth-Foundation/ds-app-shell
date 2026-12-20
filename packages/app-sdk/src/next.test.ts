import { createDsNext } from './next.js';

// Stands in for Next's prerender bailout: cookies() is where a page turns dynamic.
const DYNAMIC = new Error('cookies() during prerender');
vi.mock('next/headers', () => ({ cookies: vi.fn(async () => Promise.reject(DYNAMIC)) }));

describe('createDsNext', () => {
  it('lets `next build` prerender without the DS_* variables', async () => {
    const ds = createDsNext({ auth: { issuer: '', clientId: '', appUrl: '', cookiePrefix: '', sessionSecret: '' } });
    await expect(ds.getSession()).rejects.toBe(DYNAMIC);
    await expect(ds.silentSignInFailed()).rejects.toBe(DYNAMIC);
  });
});
