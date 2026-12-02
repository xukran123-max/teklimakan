const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { TextDecoder } = require('node:util');

const root = path.resolve(__dirname, '..');

function readJson(relative) {
  const bytes = fs.readFileSync(path.join(root, relative));
  assert.notDeepEqual(bytes.subarray(0, 3), Buffer.from([0xef, 0xbb, 0xbf]), 'No UTF-8 BOM');
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

test('asset links contain the exact Android app association in valid UTF-8 without BOM', () => {
  assert.deepEqual(readJson('.well-known/assetlinks.json'), [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: 'taklimakan.app',
        sha256_cert_fingerprints: [
          '18:E6:3C:00:6D:67:D5:CE:69:41:C5:9D:E7:AC:23:20:E4:4C:6B:4F:BC:B5:8A:5B:11:41:9F:58:CC:E4:2E:E2'
        ]
      }
    }
  ]);
});

test('Vercel preserves both broadcast crons and serves asset links as JSON', () => {
  const config = readJson('vercel.json');
  assert.deepEqual(config.crons, [
    { path: '/api/daily-broadcast?action=social_only', schedule: '30 16 * * *' },
    { path: '/api/daily-broadcast?action=push_only', schedule: '30 14 * * *' }
  ]);
  const rule = config.headers.find(entry => entry.source === '/.well-known/assetlinks.json');
  assert.ok(rule, 'Asset links header rule exists');
  assert.ok(rule.headers.some(header => header.key.toLowerCase() === 'content-type'
    && header.value === 'application/json; charset=utf-8'));
  assert.ok(rule.headers.some(header => header.key.toLowerCase() === 'cache-control'
    && header.value === 'public, max-age=300'));
});

test('www redirect covers normal paths while excluding asset links', () => {
  const config = readJson('vercel.json');
  const rule = config.redirects.find(entry => entry.has?.some(condition =>
    condition.type === 'host' && condition.value === 'www.teklimakan.com'));
  assert.ok(rule, 'Host-conditional www redirect exists');
  assert.deepEqual(rule, {
    source: '/((?!\\.well-known/assetlinks\\.json$).*)',
    has: [{ type: 'host', value: 'www.teklimakan.com' }],
    destination: 'https://teklimakan.com/$1',
    permanent: true
  });
  const pattern = new RegExp(`^${rule.source}$`);
  for (const pathname of ['/', '/p/prd-100', '/seidiye']) {
    assert.ok(pattern.test(pathname), `Redirect matches ${pathname}`);
  }
  assert.equal(pattern.test('/.well-known/assetlinks.json'), false);
});
