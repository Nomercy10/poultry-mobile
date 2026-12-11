import { deriveApiUrl, LIVE_API_URL, requireHttps } from './config';

describe('deriveApiUrl', () => {
  it('uses EXPO_PUBLIC_API_URL when set, without a trailing slash', () => {
    expect(deriveApiUrl({ envUrl: 'https://api.example.com/api/v1/', hostUri: '192.168.1.20:8081', platform: 'ios' })).toBe(
      'https://api.example.com/api/v1',
    );
  });

  it("points a phone at the laptop's LAN IP (Expo Go)", () => {
    expect(deriveApiUrl({ hostUri: '192.168.1.20:8081', platform: 'android' })).toBe('http://192.168.1.20:4000/api/v1');
    expect(deriveApiUrl({ hostUri: '10.0.0.7:8081', platform: 'ios' })).toBe('http://10.0.0.7:4000/api/v1');
  });

  it("points a development build at the Mac's .local name", () => {
    expect(deriveApiUrl({ hostUri: 'Rushikeshs-MacBook-Air.local:8081', platform: 'ios' })).toBe(
      'http://Rushikeshs-MacBook-Air.local:4000/api/v1',
    );
    expect(deriveApiUrl({ hostUri: 'evil.example.com:8081', platform: 'ios' })).toBe('http://localhost:4000/api/v1');
  });

  it('uses localhost on web', () => {
    expect(deriveApiUrl({ hostUri: '192.168.1.20:8081', platform: 'web' })).toBe('http://localhost:4000/api/v1');
  });

  it('falls back to localhost for tunnel hosts, which cannot reach the laptop backend', () => {
    expect(deriveApiUrl({ hostUri: 'abc-anonymous-8081.exp.direct', platform: 'ios' })).toBe('http://localhost:4000/api/v1');
  });
});

describe('web opened from the LAN', () => {
  it("uses the page's LAN host instead of localhost", () => {
    expect(deriveApiUrl({ platform: 'web', webHost: '192.168.1.36' })).toBe('http://192.168.1.36:4000/api/v1');
    expect(deriveApiUrl({ platform: 'web', webHost: 'localhost' })).toBe('http://localhost:4000/api/v1');
    expect(deriveApiUrl({ platform: 'web', webHost: 'evil.example.com' })).toBe('http://localhost:4000/api/v1');
  });
});

describe('release builds', () => {
  it('use the live server over https, never a laptop', () => {
    expect(LIVE_API_URL).toMatch(/^https:\/\/.+\/api\/v1$/);
    expect(deriveApiUrl({ platform: 'android', dev: false })).toBe(LIVE_API_URL);
    expect(deriveApiUrl({ platform: 'ios', hostUri: '192.168.1.20:8081', envUrl: ' ', dev: false })).toBe(LIVE_API_URL);
  });

  it('can be pointed elsewhere, but only over https', () => {
    expect(deriveApiUrl({ platform: 'ios', envUrl: 'https://staging.example.com/api/v1', dev: false })).toBe('https://staging.example.com/api/v1');
    expect(() => deriveApiUrl({ platform: 'ios', envUrl: 'http://staging.example.com/api/v1', dev: false })).toThrow(/insecure/);
  });
});

describe('requireHttps', () => {
  it('allows http only in development', () => {
    expect(requireHttps('http://192.168.1.36:4000/api/v1', true)).toBe('http://192.168.1.36:4000/api/v1');
    expect(() => requireHttps('http://api.example.com/api/v1', false)).toThrow(/insecure/);
    expect(requireHttps('https://api.example.com/api/v1', false)).toBe('https://api.example.com/api/v1');
  });
});
