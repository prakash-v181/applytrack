import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';

const allowedOrigin = 'https://applytrack-test.example';
process.env.CLIENT_ORIGIN = allowedOrigin;

const { default: app, createApp } = await import('../src/app.js');

test('health endpoint returns the API status as JSON', async () => {
  const response = await request(app).get('/api/health');

  assert.equal(response.status, 200);
  assert.match(response.headers['content-type'], /application\/json/);
  assert.deepEqual(response.body, {
    status: 'ok',
    service: 'applytrack-api',
  });
});

test('health endpoint allows the configured frontend origin', async () => {
  const response = await request(app)
    .get('/api/health')
    .set('Origin', allowedOrigin);

  assert.equal(response.headers['access-control-allow-origin'], allowedOrigin);
});

test('requests without an Origin header do not receive wildcard CORS permission', async () => {
  const response = await request(app).get('/api/health');

  assert.equal(response.headers['access-control-allow-origin'], undefined);
  assert.equal(response.headers['access-control-allow-credentials'], undefined);
});

test('CORS does not allow an untrusted origin', async () => {
  const untrustedOrigin = 'https://untrusted.example';
  const response = await request(app)
    .get('/api/health')
    .set('Origin', untrustedOrigin);

  assert.equal(response.headers['access-control-allow-origin'], undefined);
  assert.equal(response.headers['access-control-allow-credentials'], undefined);
});

test('CORS accepts the configured LAN frontend origin exactly', async () => {
  const previousOrigin = process.env.CLIENT_ORIGIN;
  const lanOrigin = 'http://192.168.1.5:5173';
  process.env.CLIENT_ORIGIN = lanOrigin;

  try {
    const lanApp = createApp();
    const allowed = await request(lanApp).get('/api/health').set('Origin', lanOrigin);
    const rejected = await request(lanApp).get('/api/health').set('Origin', `${lanOrigin}.attacker.example`);

    assert.equal(allowed.headers['access-control-allow-origin'], lanOrigin);
    assert.equal(allowed.headers['access-control-allow-credentials'], 'true');
    assert.equal(rejected.headers['access-control-allow-origin'], undefined);
    assert.equal(rejected.headers['access-control-allow-credentials'], undefined);
  } finally {
    if (previousOrigin === undefined) delete process.env.CLIENT_ORIGIN;
    else process.env.CLIENT_ORIGIN = previousOrigin;
  }
});

test('credentialed preflight accepts the configured origin and rejects an untrusted origin', async () => {
  const allowed = await request(app)
    .options('/api/auth/logout')
    .set('Origin', allowedOrigin)
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', 'content-type');
  const rejected = await request(app)
    .options('/api/auth/logout')
    .set('Origin', 'https://untrusted.example')
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', 'content-type');

  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers['access-control-allow-origin'], allowedOrigin);
  assert.equal(allowed.headers['access-control-allow-credentials'], 'true');
  assert.match(allowed.headers['access-control-allow-methods'], /POST/);
  assert.match(allowed.headers['access-control-allow-headers'], /content-type/i);
  // With no matching CORS headers the browser cannot use this response; Express
  // continues to its default OPTIONS response for the unknown origin.
  assert.equal(rejected.status, 200);
  assert.equal(rejected.headers['access-control-allow-origin'], undefined);
  assert.equal(rejected.headers['access-control-allow-credentials'], undefined);
});
