import { delay, HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { Client } from '../src/client.js';
import { server } from './setup.js';
import { readFixture } from './test-utils.js';

const BASE_URL = 'https://example.com';

describe('Client#smartAuthMetadata race with empty CapabilityStatement', () => {
  it('returns .well-known/smart-configuration endpoints even when /metadata without oauth-uris responds first', async () => {
    const client = new Client({ baseUrl: BASE_URL });

    server.use(
      http.get(`${BASE_URL}/metadata`, () =>
        HttpResponse.json(readFixture('no-smart-oauth-uri-capability-statement.json')),
      ),
      http.get(`${BASE_URL}/.well-known/smart-configuration`, async () => {
        await delay(30);
        return HttpResponse.json(readFixture('well-known.json'));
      }),
      http.get(`${BASE_URL}/.well-known/openid-configuration`, () => new HttpResponse(null, { status: 404 })),
    );

    const authMetadata = await client.smartAuthMetadata();
    expect(authMetadata).toEqual({
      authorizeUrl: new URL('https://launch.smarthealthit.org/v/r4/auth/authorize'),
      tokenUrl: new URL('https://launch.smarthealthit.org/v/r4/auth/token'),
      registerUrl: undefined,
    });
  });

  it('rejects when all three discovery endpoints fail', async () => {
    const client = new Client({ baseUrl: BASE_URL });

    server.use(
      http.get(`${BASE_URL}/metadata`, () => new HttpResponse(null, { status: 500 })),
      http.get(`${BASE_URL}/.well-known/smart-configuration`, () => new HttpResponse(null, { status: 404 })),
      http.get(`${BASE_URL}/.well-known/openid-configuration`, () => new HttpResponse(null, { status: 404 })),
    );

    await expect(client.smartAuthMetadata()).rejects.toThrow();
  });
});
