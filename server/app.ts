import express from 'express';

export interface AppOptions {
  dbPath: string;
  uploadsDir: string;
}

export function buildApp(opts: AppOptions) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/uploads', express.static(opts.uploadsDir));
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  return app;
}
