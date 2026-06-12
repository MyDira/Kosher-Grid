import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { buildApp } from '../app';

function tempApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-test-'));
  return buildApp({ dbPath: ':memory:', uploadsDir: dir });
}

beforeAll(() => {
  process.env.ADMIN_PASSWORD = 'pw123';
  process.env.SESSION_SECRET = 'test-secret';
  delete process.env.MAPBOX_TOKEN;
});

describe('config', () => {
  it('returns mapbox token (null when unset) and trust visibility', async () => {
    const res = await request(tempApp()).get('/api/config');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ mapboxToken: null, showTrustPublic: false });
  });
});

describe('admin auth', () => {
  it('session is false by default', async () => {
    const res = await request(tempApp()).get('/api/admin/session');
    expect(res.body).toEqual({ admin: false });
  });

  it('rejects wrong password', async () => {
    const res = await request(tempApp()).post('/api/admin/login').send({ password: 'wrong' });
    expect(res.status).toBe(401);
  });

  it('logs in, persists session, logs out', async () => {
    const agent = request.agent(tempApp());
    const login = await agent.post('/api/admin/login').send({ password: 'pw123' });
    expect(login.status).toBe(200);
    expect((await agent.get('/api/admin/session')).body).toEqual({ admin: true });
    await agent.post('/api/admin/logout');
    expect((await agent.get('/api/admin/session')).body).toEqual({ admin: false });
  });

  it('admin data routes are gated', async () => {
    const res = await request(tempApp()).get('/api/admin/suggestions');
    expect(res.status).toBe(401);
  });
});
