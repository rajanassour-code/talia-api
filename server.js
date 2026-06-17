import express    from 'express';
import cors       from 'cors';
import dotenv     from 'dotenv';
import path       from 'path';
import { fileURLToPath } from 'url';

import productsRouter   from './routes/products.js';
import categoriesRouter from './routes/categories.js';
import storeRouter      from './routes/store.js';
import purchasesRouter  from './routes/purchases.js';
import contactRouter    from './routes/contact.js';
import newsletterRouter from './routes/newsletter.js';
import authRouter       from './routes/auth.js';
import uploadRouter     from './routes/upload.js';
import mcpRouter        from './routes/mcp.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app  = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: [
    'https://coffeeshop.rajanassour.com',
    'https://www.rajanassour.com',
    'https://rajanassour.com',
    'http://localhost:5173',
    'http://localhost:4173',
  ],
  credentials: true,
}));

app.use(express.json());

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/products',   productsRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/store',      storeRouter);
app.use('/api/purchases',  purchasesRouter);
app.use('/api/contact',    contactRouter);
app.use('/api/newsletter', newsletterRouter);
app.use('/api/auth',       authRouter);
app.use('/api/upload',     uploadRouter);
app.use('/api/mcp',        mcpRouter);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));

app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`\n🚀 Talia Coffee API running on port ${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health\n`);
});
