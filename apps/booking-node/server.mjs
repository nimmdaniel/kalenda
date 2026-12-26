import express from 'express';

import gymCheck from './api/gym-check.mjs';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
app.use(gymCheck);
app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.status === 413 ? 413 : 422;
  res.status(status).json({ detail: status === 413 ? 'Anfrage zu groß.' : 'Ungültige Eingabe.' });
});

export default app;
