import { secureStorage } from '@/lib/secure-storage';

import { useAuth } from './auth';

const mockStore = new Map<string, string>();
jest.mock('@/lib/secure-storage', () => ({
  secureStorage: {
    get: jest.fn(async (k: string) => mockStore.get(k) ?? null),
    set: jest.fn(async (k: string, v: string) => void mockStore.set(k, v)),
    remove: jest.fn(async (k: string) => void mockStore.delete(k)),
  },
}));

const KEY = 'poultry.refreshToken';
const fetchMock = jest.fn();
const reply = (status: number, body: unknown) =>
  Promise.resolve({ status, ok: status < 300, json: () => Promise.resolve(body) } as Response);
const tokens = () => reply(200, { success: true, data: { accessToken: 'a', refreshToken: 'r2' } });
const me = () => reply(200, { success: true, data: { id: 'u1', name: 'Asha', email: 'a@farm.in', role: 'ADMIN', permissions: [] } });

/** Answers by path; anything not listed has no signal. */
function server(routes: Record<string, () => Promise<Response>>) {
  fetchMock.mockImplementation((url: string) => {
    const path = Object.keys(routes).find((p) => url.endsWith(p));
    return path ? routes[path]() : Promise.reject(new TypeError('Network request failed'));
  });
}

describe('opening the app with a saved login', () => {
  beforeEach(() => {
    mockStore.clear();
    mockStore.set(KEY, 'r1');
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    useAuth.setState({ status: 'booting', accessToken: null, user: null });
  });

  it('keeps the login when there is no signal, then opens the farm when it is back', async () => {
    server({});
    await useAuth.getState().bootstrap();
    expect(useAuth.getState().status).toBe('offline');
    expect(await secureStorage.get(KEY)).toBe('r1');

    server({ '/auth/refresh': tokens, '/auth/me': me });
    await useAuth.getState().bootstrap();
    expect(useAuth.getState()).toMatchObject({ status: 'signedIn', user: { id: 'u1' } });
    expect(await secureStorage.get(KEY)).toBe('r2');
  });

  it.each([429, 500, 503])('keeps the login when the server answers %i', async (status) => {
    server({ '/auth/refresh': () => reply(status, { success: false, message: 'Busy' }) });
    await useAuth.getState().bootstrap();
    expect(useAuth.getState().status).toBe('offline');
    expect(await secureStorage.get(KEY)).toBe('r1');
  });

  it('keeps the login when the signal drops half way', async () => {
    server({ '/auth/refresh': tokens });
    await useAuth.getState().bootstrap();
    expect(useAuth.getState().status).toBe('offline');
    expect(await secureStorage.get(KEY)).toBe('r2');
  });

  it('logs out when the server refuses the login', async () => {
    server({ '/auth/refresh': () => reply(401, { success: false, message: 'Revoked' }) });
    await useAuth.getState().bootstrap();
    expect(useAuth.getState().status).toBe('signedOut');
    expect(await secureStorage.get(KEY)).toBeNull();
  });

  it('asks for a login when none is saved', async () => {
    mockStore.clear();
    await useAuth.getState().bootstrap();
    expect(useAuth.getState().status).toBe('signedOut');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('forgets a deleted account without calling the server', async () => {
    useAuth.setState({ status: 'signedIn', accessToken: 'a' });
    await useAuth.getState().forgetSession();
    expect(useAuth.getState()).toMatchObject({ status: 'signedOut', user: null });
    expect(await secureStorage.get(KEY)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
