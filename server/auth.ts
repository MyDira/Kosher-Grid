import { Router, type RequestHandler } from 'express';
import cookieSession from 'cookie-session';
import { timingSafeEqual } from 'node:crypto';

export const sessionMiddleware = () =>
  cookieSession({
    name: 'kg_session',
    secret: process.env.SESSION_SECRET || 'dev-secret',
    maxAge: 1000 * 60 * 60 * 24 * 7,
    sameSite: 'lax',
  });

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (req.session?.admin) return next();
  res.status(401).json({ error: 'Unauthorized' });
};

const safeEqual = (a: string, b: string) => {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
};

export function authRoutes() {
  const r = Router();
  r.post('/login', (req, res) => {
    const expected = process.env.ADMIN_PASSWORD;
    if (!expected) return res.status(500).json({ error: 'ADMIN_PASSWORD not configured' });
    if (typeof req.body?.password !== 'string' || !safeEqual(req.body.password, expected)) {
      return res.status(401).json({ error: 'Wrong password' });
    }
    req.session!.admin = true;
    res.json({ admin: true });
  });
  r.post('/logout', (req, res) => {
    req.session = null;
    res.json({ admin: false });
  });
  r.get('/session', (req, res) => res.json({ admin: !!req.session?.admin }));
  return r;
}
