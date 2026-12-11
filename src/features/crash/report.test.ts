import { buildReport, redact } from './report';

describe('crash reports', () => {
  it('hides emails and long numbers, and keeps the rest readable', () => {
    expect(redact('No customer asha.patil@farm.in')).toBe('No customer [email]');
    expect(redact('Call +91 98765 43210 now')).toBe('Call [number] now');
    expect(redact('at render (index.bundle:1:20345)')).toBe('at render (index.bundle:1:20345)');
  });

  it('says what broke and where, and caps the size', () => {
    const report = buildReport(new TypeError('x'.repeat(900)), true);
    expect(report.message).toHaveLength(500);
    expect(report.message.startsWith('TypeError: xxx')).toBe(true);
    expect(report.fatal).toBe(true);
    expect(Object.keys(report).sort()).toEqual(['appVersion', 'fatal', 'message', 'osVersion', 'platform', 'stack']);
  });

  it('copes with things that are not errors', () => {
    expect(buildReport('boom', false).message).toBe('Error: boom');
    expect(buildReport(undefined, false).message).toBe('Error: undefined');
  });
});
