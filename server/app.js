const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const authRoutes = require('./routes/auth');
const postRoutes = require('./routes/posts');
const researchRoutes = require('./routes/research');
const userRoutes = require('./routes/users');
const geminiRoutes = require('./routes/gemini');

const app = express();

// Hinter dem Render-/IONOS-Proxy: korrekte Client-IP für Rate-Limiting.
app.set('trust proxy', 1);

// Sicherheits-Header (HSTS, noSniff, frameguard …).
// CSP ist vorerst deaktiviert, weil das Frontend noch Inline-onclick-Handler
// nutzt – sobald diese entfernt sind, sollte eine strikte CSP gesetzt werden.
app.use(helmet({ contentSecurityPolicy: false }));

// CORS: Origin-Allowlist aus ALLOWED_ORIGINS (kommagetrennt).
// Ohne Origin-Header (same-origin / Server-zu-Server) wird immer erlaubt.
// Ist ALLOWED_ORIGINS leer, bleibt das Verhalten offen (mit Warnung) –
// für Produktion die erlaubten Domains setzen.
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

if (allowedOrigins.length === 0) {
  console.warn('WARNUNG: ALLOWED_ORIGINS ist nicht gesetzt – CORS erlaubt alle Origins.');
}

const corsOptions = {
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Nicht durch CORS erlaubt'));
  }
};

// CORS: Preflight (OPTIONS) zuerst, dann alle übrigen Methoden
app.options('*', cors(corsOptions));
app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));

// Health-Check für Render (verhindert Cold-Start-Timeout)
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// API-Routen
app.use('/api/auth', authRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/research', researchRoutes);
app.use('/api/users', userRoutes);
app.use('/api/gemini', geminiRoutes);

// Statische Dateien (muss VOR dem SPA-Catch-all stehen)
app.use(express.static(path.join(__dirname, '../client')));

// SPA Fallback – alle nicht-API GET-Anfragen → index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/index.html'));
});

// Fehlerbehandlung
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).send('Etwas ist schiefgelaufen!');
});

module.exports = app;
