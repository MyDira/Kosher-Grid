import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import { buildApp } from './app';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const uploadsDir = path.join(root, 'uploads');
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });

const app = buildApp({ dbPath: path.join(dataDir, 'kosher-grid.db'), uploadsDir });
const port = Number(process.env.PORT || 3001);
app.listen(port, () => console.log(`Kosher Grid API on http://localhost:${port}`));
