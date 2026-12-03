/**
 * @fileoverview Controlador de autenticación y gestión de sesiones para Óptica Güzellik.
 * Implementa registro de usuarios, inicio de sesión con emisión de JWT, cambio de
 * contraseña del usuario autenticado y verificación de vigencia del token Bearer.
 */

const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { handleServerError } = require('../middleware/errorHandler');

/**
 * Registra un nuevo usuario en el sistema cifrando su contraseña con bcrypt.
 * Valida que el correo electrónico no exista previamente antes de persistir el documento.
 *
 * @param {import('express').Request} req - Cuerpo con `nombre`, `email`, `password`, `rol` y `telefono`.
 * @param {import('express').Response} res - Retorna 201 con datos públicos del usuario creado o 400 si el email ya existe.
 */
exports.register = async (req, res) => {
  try {
    const { nombre, email, password, rol, telefono } = req.body;
    
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'El email ya está registrado' });
    }
    
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    
    const user = new User({
      nombre,
      email,
      password: hashedPassword,
      rol,
      telefono
    });
    
    await user.save();
    
    res.status(201).json({ 
      message: 'Usuario creado exitosamente',
      user: {
        id: user._id,
        nombre: user.nombre,
        email: user.email,
        rol: user.rol
      }
    });
  } catch (error) {
    return handleServerError(res, error, 'Error al registrar el usuario');
  }
};

/**
 * Autentica a un usuario activo mediante correo (insensible a mayúsculas) y contraseña.
 * Emite un JWT firmado con `JWT_SECRET` y expiración de 8 horas junto con el perfil básico.
 *
 * @param {import('express').Request} req - Cuerpo con `email` y `password`.
 * @param {import('express').Response} res - Retorna `{ token, user }` o 401 ante credenciales inválidas.
 */
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const emailTrim = (email || '').trim();
    if (!emailTrim) {
      return res.status(400).json({ message: 'El correo es obligatorio' });
    }

    // Escapa caracteres especiales de regex para búsqueda case-insensitive exacta sin riesgo de inyección.
    const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const user = await User.findOne({
      email: new RegExp(`^${escapeRegex(emailTrim)}$`, 'i'),
      activo: true,
    });
    
    if (!user) {
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    
    if (!isMatch) {
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }
    
    const tokenPayload = jwt.sign(
      {
        id: user._id.toString(),
        email: user.email,
        rol: user.rol,
      },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({
      token: tokenPayload,
      user: {
        id: user._id,
        nombre: user.nombre,
        email: user.email,
        rol: user.rol
      }
    });
  } catch (error) {
    return handleServerError(res, error, 'Error al iniciar sesión');
  }
};

/**
 * Permite al usuario autenticado actualizar su propia contraseña previa verificación
 * de la contraseña actual. Requiere `req.userId` poblado por el middleware de autenticación.
 *
 * @param {import('express').Request} req - Cuerpo con `passwordActual` y `passwordNueva`.
 * @param {import('express').Response} res - Retorna confirmación 200, 401 si la clave actual no coincide o 404 si no existe el usuario.
 */
exports.changePassword = async (req, res) => {
  try {
    const { passwordActual, passwordNueva } = req.body;

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    const isMatch = await bcrypt.compare(passwordActual, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'La contraseña actual es incorrecta' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(passwordNueva, salt);
    await user.save();

    res.json({ message: 'Contraseña actualizada correctamente' });
  } catch (error) {
    return handleServerError(res, error, 'Error al cambiar la contraseña');
  }
};

/**
 * Valida la firma y vigencia de un token JWT enviado en el encabezado `Authorization`
 * y comprueba que el usuario asociado siga existiendo y activo en MongoDB.
 *
 * @param {import('express').Request} req - Encabezado `Authorization: Bearer <token>`.
 * @param {import('express').Response} res - Retorna `{ user }` sin contraseña o 401 si el token/usuario no es válido.
 */
exports.verifyToken = async (req, res) => {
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
      return res.status(401).json({ message: 'Token requerido' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    
    if (!user) {
      return res.status(401).json({ message: 'Usuario no encontrado' });
    }
    
    if (!user.activo) {
      return res.status(401).json({ message: 'Usuario inactivo' });
    }
    
    res.json({ user });
  } catch (error) {
    res.status(401).json({ message: 'Token inválido' });
  }
};