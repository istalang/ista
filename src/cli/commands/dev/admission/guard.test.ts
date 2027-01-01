/** Who `ista dev`'s server answers (guard.ts): its own page at its own address, with the token. */

import { describe, expect, it } from 'vitest';
import { admitted } from './guard.ts';

const guarded = { host: '127.0.0.1:4780', token: 'the-token' };

const asked = (url: string, headers: Record<string, string> = {}) =>
  admitted({ url, headers: { host: guarded.host, ...headers } }, guarded);

describe("a request to ista dev's server", () => {
  it('is answered below the token, at its own address, from its own page or nobody', () => {
    expect(asked('/the-token/')).not.toHaveProperty('status');
    expect(asked('/the-token/events?after=s:4')).not.toHaveProperty('status');
    expect(asked('/the-token/commands', { origin: 'http://127.0.0.1:4780' })).not.toHaveProperty(
      'status',
    );
    expect(asked('/the-token/page.js', { 'sec-fetch-site': 'same-origin' })).not.toHaveProperty(
      'status',
    );
    expect(asked('/the-token/', { 'sec-fetch-site': 'none' })).not.toHaveProperty('status');
  });

  it('is refused without the token, whatever else it holds', () => {
    for (const url of ['/', '/events', '/other-token/', '/the-token', '/x/the-token/', '']) {
      expect(asked(url)).toMatchObject({ status: 401 });
    }
    expect(asked('/?token=the-token')).toMatchObject({ status: 401 });
  });

  it('is refused at any name but its own address: another site pointed at this machine', () => {
    for (const host of ['evil.example', 'localhost:4780', '127.0.0.1', '127.0.0.1:4781']) {
      expect(asked('/the-token/', { host })).toMatchObject({ status: 403 });
    }
    expect(admitted({ url: '/the-token/', headers: {} }, guarded)).toMatchObject({ status: 403 });
  });

  it("is refused from another site's page, another port of this machine among them", () => {
    for (const origin of ['http://evil.example', 'http://127.0.0.1:5173', 'null']) {
      expect(asked('/the-token/commands', { origin })).toMatchObject({ status: 403 });
    }
    for (const site of ['cross-site', 'same-site']) {
      expect(asked('/the-token/events', { 'sec-fetch-site': site })).toMatchObject({ status: 403 });
    }
  });

  it('lets a link followed from another page reach the page itself, and nothing else', () => {
    const followed = { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'navigate' };
    expect(asked('/the-token/', followed)).not.toHaveProperty('status');
    expect(asked('/the-token/events', followed)).toMatchObject({ status: 403 });
    expect(asked('/other/', followed)).toMatchObject({ status: 403 });
  });

  it('names what lies below the token, and its query apart', () => {
    expect(asked('/the-token/')).toMatchObject({ path: '' });
    const panel = asked('/the-token/panels/mail/out%20box.js?attempt=2');
    expect(panel).toMatchObject({ path: 'panels/mail/out%20box.js' });
    expect('query' in panel && panel.query.get('attempt')).toBe('2');
    expect(asked('/the-tokem/')).toMatchObject({ status: 401 });
  });
});
