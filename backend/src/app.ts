import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { apiRouter } from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { limits } from './middleware/rate-limit.js';
import { uploadsStaticOptions } from './middleware/upload.js';

export const app = express();

app.disable('x-powered-by');
// Behind a proxy, use its X-Forwarded-For so rate limits see real client IPs.
app.set('trust proxy', env.TRUST_PROXY);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    hsts: env.isProduction ? { maxAge: 31536000, includeSubDomains: true } : false,
  })
);
// The mobile app does not send an Origin header, so CORS only matters for the web admin panel.
app.use(cors({ origin: env.corsOrigins, maxAge: 600 }));
app.use(express.json({ limit: '100kb' }));

app.use('/uploads', express.static(env.UPLOAD_DIR, uploadsStaticOptions));
app.use('/api/v1', limits.global, apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);
