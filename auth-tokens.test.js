import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createTokenVerifier, parseClientTokens, parseTtlSeconds } from './auth-tokens.js';

const hex = v => crypto.createHash('sha256').update(v).digest('hex');

test('empty or missing token is rejected even when no static token is configured', () => {
  for (const staticToken of ['', undefined, 'configured']) {
    const verify = createTokenVerifier({ staticToken, accessTokens: new Map(), ttlSeconds: 60 });
    for (const token of ['', undefined, null, ['configured']]) assert.equal(verify(token), null);
  }
});

test('static and named client tokens are accepted, their hashes are not', () => {
  const clients = parseClientTokens('antigravity:' + hex('agv'));
  const verify = createTokenVerifier({ staticToken: 'main', clients, accessTokens: new Map(), ttlSeconds: 60 });
  assert.equal(verify('main'), 'static');
  assert.equal(verify('agv'), 'client:antigravity');
  assert.equal(verify(hex('agv')), null);
  assert.equal(verify('other'), null);
});

test('oauth tokens expire and are removed', () => {
  let time = 0;
  const accessTokens = new Map([['t', { created: 0 }]]);
  const verify = createTokenVerifier({ staticToken: '', accessTokens, ttlSeconds: 60, now: () => time });
  time = 59999; assert.equal(verify('t'), 'oauth');
  time = 60000; assert.equal(verify('t'), null);
  assert.equal(accessTokens.size, 0);
});

test('invalid configuration is ignored safely', () => {
  let warnings = 0;
  assert.deepEqual(parseClientTokens('bad,x:123, :', () => warnings++), []);
  assert.equal(warnings, 3);
  for (const v of [undefined, '', '0', '-1', 'abc', '1.5']) assert.equal(parseTtlSeconds(v), 86400);
  assert.equal(parseTtlSeconds('3600'), 3600);
});
