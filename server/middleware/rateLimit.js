const rateLimit = require('express-rate-limit');

// Login/Registrierung: schützt vor Brute-Force-Angriffen auf Passwörter.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 Minuten
  max: 20,                  // 20 Versuche pro IP und Fenster
  standardHeaders: true,
  legacyHeaders: false,
  message: { msg: 'Zu viele Anmeldeversuche. Bitte in 15 Minuten erneut versuchen.' }
});

// KI-Endpoint: begrenzt teure Anfragen an die externen KI-Provider.
const aiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 Minute
  max: 10,             // 10 Anfragen pro IP und Minute
  standardHeaders: true,
  legacyHeaders: false,
  message: { msg: 'Zu viele KI-Anfragen. Bitte einen Moment warten.' }
});

// Öffentliche Schreib-Endpoints (z. B. Lernkarten ohne Login): Spam-Schutz.
const writeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 Stunde
  max: 30,                  // 30 Einträge pro IP und Stunde
  standardHeaders: true,
  legacyHeaders: false,
  message: { msg: 'Zu viele Einträge in kurzer Zeit. Bitte später erneut versuchen.' }
});

module.exports = { authLimiter, aiLimiter, writeLimiter };
