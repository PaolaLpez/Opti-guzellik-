/**
 * @fileoverview Middlewares de autenticación JWT y autorización basada en roles (RBAC)
 * para las rutas protegidas de Óptica Güzellik.
 */

const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Extrae y verifica el token Bearer del encabezado `Authorization`, confirma que el
 * usuario siga existiendo y activo en MongoDB, y adjunta `req.user`, `req.userId` y
 * `req.userRol` para los middlewares y controladores posteriores.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
exports.verificarToken = async (req, res, next) => {
  try {
    const authHeader = req.header('Authorization');
    const raw =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';

    const token =
      raw && raw !== 'null' && raw !== 'undefined'
        ? raw
        : null;

    if (!token) {
      return res.status(401).json({ message: 'Acceso denegado. Token requerido.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    
    if (!user) {
      return res.status(401).json({ message: 'Usuario no encontrado' });
    }
    
    if (!user.activo) {
      return res.status(401).json({ message: 'Usuario inactivo' });
    }
    
    req.user = user;
    req.userId = decoded.id;
    req.userRol = decoded.rol;
    
    next();
  } catch (error) {
    console.error('Error en verificarToken:', error);
    res.status(401).json({ message: 'Token inválido' });
  }
};

/**
 * Restringe el acceso exclusivamente a usuarios con rol `admin`.
 * Debe ejecutarse después de `verificarToken`.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
exports.esAdmin = (req, res, next) => {
  if (req.userRol !== 'admin') {
    return res.status(403).json({ message: 'Acceso denegado. Se requiere rol de administrador.' });
  }
  next();
};

/**
 * Permite el acceso a usuarios con rol `admin` o `empleado`.
 * Debe ejecutarse después de `verificarToken`.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
exports.esAdminOEmpleado = (req, res, next) => {
  if (req.userRol !== 'admin' && req.userRol !== 'empleado') {
    return res.status(403).json({ message: 'Acceso denegado. Se requiere rol de administrador o empleado.' });
  }
  next();
};