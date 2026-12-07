/**
 * @fileoverview Definición de rutas de autenticación (`/api/auth`) para Óptica Güzellik.
 * Expone registro condicional (`ALLOW_REGISTER === 'true'`), inicio de sesión, verificación
 * de token JWT y cambio de contraseña autenticado, protegidos con rate limiting y validación.
 */

const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { register, login, verifyToken, changePassword } = require('../controllers/authController');
const { authLimiter } = require('../middleware/rateLimiters');
const { handleValidationErrors } = require('../middleware/handleValidation');
const { verificarToken } = require('../middleware/authMiddleware');
const {
  loginValidators,
  registerValidators,
  changePasswordValidators,
} = require('../validators/authValidators');

/**
 * POST /api/auth/register
 * Bloqueado por defecto en producción salvo que `ALLOW_REGISTER=true` esté habilitado explícitamente.
 */
router.post(
  '/register',
  (req, res, next) => {
    if (process.env.ALLOW_REGISTER !== 'true') {
      return res.status(403).json({
        message: 'El registro público está deshabilitado. Contacta al administrador.',
      });
    }
    next();
  },
  authLimiter,
  registerValidators,
  handleValidationErrors,
  register
);

/** POST /api/auth/login - Autenticación con credenciales protegida por `authLimiter`. */
router.post('/login', authLimiter, loginValidators, handleValidationErrors, login);

/** GET /api/auth/verify - Valida la vigencia del JWT Bearer y devuelve el usuario activo. */
router.get('/verify', verifyToken);

/** PUT /api/auth/cambiar-password - Cambio de contraseña del usuario autenticado. */
router.put(
  '/cambiar-password',
  verificarToken,
  authLimiter,
  changePasswordValidators,
  handleValidationErrors,
  changePassword
);

module.exports = router;
