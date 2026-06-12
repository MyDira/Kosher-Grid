import express, { type NextFunction, type Request, type Response } from 'express';
import { createDb, type DB } from './db';
import { getSetting } from './db/mappers';
import { authRoutes, requireAdmin, sessionMiddleware } from './auth';
import { restaurantsRoutes } from './routes/restaurants';
import { suggestionsRoutes } from './routes/suggestions';

export interface AppOptions {
  dbPath: string;
  uploadsDir: string;
}

export function buildApp(opts: AppOptions) {
  const app = express();
  const db: DB = createDb(opts.dbPath);
  app.locals.db = db;
  app.locals.uploadsDir = opts.uploadsDir;

  app.use(express.json({ limit: '2mb' }));
  app.use(sessionMiddleware());
  app.use('/uploads', express.static(opts.uploadsDir));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  app.get('/api/config', (_req, res) => {
    res.json({
      mapboxToken: process.env.MAPBOX_TOKEN || null,
      showTrustPublic: getSetting(db, 'show_trust_public', 'false') === 'true',
    });
  });

  app.use('/api', restaurantsRoutes(db));
  app.use('/api', suggestionsRoutes(db));

  app.use('/api/admin', authRoutes());

  // Placeholder gate so unauthenticated /api/admin/* data requests 401 before routes exist.
  app.use('/api/admin', requireAdmin);

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  });

  return app;
}
