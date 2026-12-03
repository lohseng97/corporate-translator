import cookieParser from 'cookie-parser';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import helmet from 'helmet';
import { aiConfigured } from './ai/client.js';
import { config } from './config.js';
import { attachUser } from './lib/auth.js';
import { withRequestContext } from './lib/requestContext.js';
import { errorHandler, HttpError } from './lib/http.js';
import { authRouter } from './routes/auth.js';
import { dailyRouter } from './routes/daily.js';
import { historyRouter } from './routes/history.js';
import { phrasesRouter } from './routes/phrases.js';
import { statsRouter } from './routes/stats.js';
import { translateRouter } from './routes/translate.js';
import { xrayRouter } from './routes/xray.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(express.json({ limit: '50kb' }));
  app.use(cookieParser());
  app.use(attachUser);
  app.use(withRequestContext);

  // CSRF defence for cookie auth: state-changing requests must carry a custom header,
  // which browsers only allow cross-site after a CORS preflight (which we never approve).
  app.use('/api', (req, _res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && req.get('X-Requested-With') !== 'CorporateTranslator') {
      return next(new HttpError(403, 'Missing request header.'));
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, ai: { configured: aiConfigured(), model: config.ai.model } });
  });
  app.use('/api/auth', authRouter);
  app.use('/api/translate', translateRouter);
  app.use('/api/xray', xrayRouter);
  app.use('/api/history', historyRouter);
  app.use('/api/phrases', phrasesRouter);
  app.use('/api/daily', dailyRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Endpoint not found')));

  // Serve the built frontend in production.
  if (fs.existsSync(config.clientDist)) {
    app.use(express.static(config.clientDist));
    app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(config.clientDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
