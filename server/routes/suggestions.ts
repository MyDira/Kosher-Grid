import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import type { DB } from '../db';
import { suggestions } from '../db/schema';

const GOOGLE_HOST = /(^|\.)google\.[a-z.]+$|(^|\.)goo\.gl$/;

const suggestionInput = z.object({
  googleUrl: z
    .string()
    .url()
    .refine((u) => {
      try {
        return GOOGLE_HOST.test(new URL(u).hostname);
      } catch {
        return false;
      }
    }, 'Please paste a Google Maps link (google.com/maps or maps.app.goo.gl).'),
  note: z.string().max(2000).optional(),
  submitterName: z.string().max(200).optional(),
  submitterContact: z.string().max(200).optional(),
});

export function suggestionsRoutes(db: DB) {
  const r = Router();
  const limiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many suggestions from this address — please try again later.' },
  });

  r.post('/suggestions', limiter, (req, res) => {
    const parsed = suggestionInput.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid suggestion' });
    }
    const row = db
      .insert(suggestions)
      .values({
        googleUrl: parsed.data.googleUrl,
        note: parsed.data.note ?? null,
        submitterName: parsed.data.submitterName ?? null,
        submitterContact: parsed.data.submitterContact ?? null,
      })
      .returning()
      .get();
    res.status(201).json({ id: row.id });
  });

  return r;
}
