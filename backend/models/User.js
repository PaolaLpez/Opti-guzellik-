/**
 * @fileoverview Modelo Mongoose de `Usuario` para autenticación y control de acceso (RBAC)
 * en Óptica Güzellik. Almacena credenciales cifradas, rol (`admin` o `empleado`) y estado activo.
 */

const mongoose = require('mongoose');

/**
 * Esquema de cuenta de usuario del sistema con correo único, contraseña hasheada con bcrypt,
 * rol de autorización y bandera `activo` para suspensión sin eliminación física.
 */
const userSchema = new mongoose.Schema({
  nombre: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  rol: { type: String, enum: ['admin', 'empleado'], default: 'empleado' },
  telefono: String,
  activo: { type: Boolean, default: true },
  fecha_registro: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Usuario', userSchema); 