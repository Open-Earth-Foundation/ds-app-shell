import { describe, expect, it, vi } from 'vitest';
import { RegisteredClients } from './registered-clients.service.ts';

function fakeDatabase(rows: { id: string; clientId: string }[]) {
  const from = vi.fn().mockResolvedValue(rows);
  return { db: { select: vi.fn(() => ({ from })) }, from };
}

describe('RegisteredClients', () => {
  it('knows the apps that name each client, whatever its case', async () => {
    const { db } = fakeDatabase([
      { id: 'dummy', clientId: 'dummy-app' },
      { id: 'dummy-beta', clientId: 'Dummy-App' },
      { id: 'partner', clientId: 'partner-app' },
    ]);
    const clients = new RegisteredClients(db as never);
    expect(await clients.appsFor('DUMMY-APP')).toEqual(['dummy', 'dummy-beta']);
    expect(await clients.has('partner-app')).toBe(true);
    expect(await clients.has('someone-else')).toBe(false);
    expect(await clients.appsFor('someone-else')).toEqual([]);
  });

  it('reads the registry once until it is told the registry changed', async () => {
    const { db, from } = fakeDatabase([{ id: 'dummy', clientId: 'dummy-app' }]);
    const clients = new RegisteredClients(db as never);
    await clients.has('dummy-app');
    await clients.appsFor('dummy-app');
    expect(from).toHaveBeenCalledTimes(1);
    clients.forget();
    await clients.has('dummy-app');
    expect(from).toHaveBeenCalledTimes(2);
  });
});
