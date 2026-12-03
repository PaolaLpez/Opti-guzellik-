/**
 * @fileoverview Controlador administrativo de usuarios (empleados y administradores)
 * para Óptica Güzellik. Gestiona consulta, alta con cifrado bcrypt, actualización con
 * restablecimiento opcional de contraseña, activación/desactivación y eliminación
 * garantizando que el sistema nunca quede sin al menos un administrador activo.
 */

const User = require('../models/User');
const bcrypt = require('bcryptjs');
const { handleServerError } = require('../middleware/errorHandler');

/**
 * Obtiene el listado completo de usuarios registrados excluyendo el hash de contraseña.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
exports.getUsuarios = async (req, res) => {
  try {
    const usuarios = await User.find().select('-password');
    res.json(usuarios);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener usuarios');
  }
};

/**
 * Obtiene el perfil de un usuario por su ObjectId sin exponer el campo `password`.
 *
 * @param {import('express').Request} req - Parámetro `id`.
 * @param {import('express').Response} res
 */
exports.getUsuarioById = async (req, res) => {
  try {
    const usuario = await User.findById(req.params.id).select('-password');
    if (!usuario) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }
    res.json(usuario);
  } catch (error) {
    return handleServerError(res, error, 'Error al consultar usuario');
  }
};

/**
 * Crea un nuevo usuario verificando unicidad de correo y cifrando su contraseña con bcrypt.
 * Asigna el rol `empleado` por defecto si no se especifica y omite `password` en la respuesta.
 *
 * @param {import('express').Request} req - Cuerpo con `nombre`, `email`, `password`, `rol` y `telefono`.
 * @param {import('express').Response} res
 */
exports.createUsuario = async (req, res) => {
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
      rol: rol || 'empleado',
      telefono
    });
    
    await user.save();
    
    const userResponse = user.toObject();
    delete userResponse.password;
    
    res.status(201).json(userResponse);
  } catch (error) {
    return handleServerError(res, error, 'Error al crear usuario');
  }
};

/**
 * Actualiza los datos de un usuario existente. Si el administrador envía `password`,
 * se cifra con bcrypt para permitir restablecimiento manual (sin flujo por correo).
 *
 * @param {import('express').Request} req - Parámetro `id` y campos editables en `req.body`.
 * @param {import('express').Response} res
 */
exports.updateUsuario = async (req, res) => {
  try {
    const { nombre, email, rol, telefono, activo, password } = req.body;

    const datosActualizar = { nombre, email, rol, telefono, activo };

    // La contraseña es opcional en la edición: solo se actualiza si el admin decide restablecerla.
    if (password) {
      const salt = await bcrypt.genSalt(10);
      datosActualizar.password = await bcrypt.hash(password, salt);
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      datosActualizar,
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    res.json(user);
  } catch (error) {
    return handleServerError(res, error, 'Error al actualizar usuario');
  }
};

/**
 * Regla de seguridad operativa: impide que un administrador se elimine o desactive a sí mismo
 * o deje al sistema sin al menos una cuenta con rol `admin` activa.
 *
 * @param {string} idObjetivo - ObjectId del usuario a modificar o eliminar.
 * @param {import('express').Request} req - Petición autenticada con `req.userId`.
 * @returns {Promise<string|null>} Mensaje de bloqueo si incumple la regla, o `null` si es permitido.
 */
async function bloqueaUltimoAdmin(idObjetivo, req) {
  if (String(req.userId) === String(idObjetivo)) {
    return 'No puedes eliminar o desactivar tu propia cuenta';
  }
  const objetivo = await User.findById(idObjetivo);
  if (objetivo && objetivo.rol === 'admin' && objetivo.activo) {
    const otrosAdminsActivos = await User.countDocuments({
      rol: 'admin',
      activo: true,
      _id: { $ne: idObjetivo },
    });
    if (otrosAdminsActivos === 0) {
      return 'Debe existir al menos un administrador activo';
    }
  }
  return null;
}

/**
 * Elimina permanentemente un usuario de la base de datos (operación irreversible pensada
 * para depurar cuentas de prueba; para suspender acceso sin borrar usar `toggleActivo`).
 * Valida la salvaguarda de último administrador mediante `bloqueaUltimoAdmin`.
 *
 * @param {import('express').Request} req - Parámetro `id`.
 * @param {import('express').Response} res
 */
exports.deleteUsuario = async (req, res) => {
  try {
    const bloqueo = await bloqueaUltimoAdmin(req.params.id, req);
    if (bloqueo) {
      return res.status(400).json({ message: bloqueo });
    }

    const user = await User.findByIdAndDelete(req.params.id).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    res.json({ message: 'Usuario eliminado permanentemente', user });
  } catch (error) {
    return handleServerError(res, error, 'Error al eliminar usuario');
  }
};

/**
 * Activa o desactiva la cuenta de un usuario (`activo`). Al desactivar (`activo === false`),
 * aplica la validación `bloqueaUltimoAdmin` para evitar pérdida de acceso administrativo.
 *
 * @param {import('express').Request} req - Parámetro `id` y cuerpo `{ activo }`.
 * @param {import('express').Response} res
 */
exports.toggleActivo = async (req, res) => {
  try {
    const { activo } = req.body;

    if (activo === false) {
      const bloqueo = await bloqueaUltimoAdmin(req.params.id, req);
      if (bloqueo) {
        return res.status(400).json({ message: bloqueo });
      }
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { activo },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    res.json(user);
  } catch (error) {
    return handleServerError(res, error, 'Error al cambiar estado de usuario');
  }
};