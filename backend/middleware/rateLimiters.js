/**
 * @fileoverview Limitadores de tasa (rate limiters) basados en `express-rate-limit`
 * para proteger la API de Óptica Güzellik contra ataques de fuerza bruta y abuso de tráfico.
 */

const rateLimit = require('express-rate-limit');

/**
 * Limitador estricto para endpoints de autenticación (`/api/auth/login`, `/register`):
 * permite hasta 30 solicitudes por ventana de 15 minutos por IP.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' },
});

/**
 * Limitador general aplicado a todo el prefijo `/api`:
 * permite hasta 200 solicitudes por minuto por IP como capa base de protección.
 */
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Límite de solicitudes excedido. Intenta más tarde.' },
});

module.exports = { authLimiter, apiLimiter };
