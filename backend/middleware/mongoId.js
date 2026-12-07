/**
 * @fileoverview Middleware de validación temprana de identificadores ObjectId de MongoDB
 * en parámetros de ruta para prevenir `CastError` en los controladores de Óptica Güzellik.
 */

const mongoose = require('mongoose');

/**
 * Genera un middleware de Express que valida que `req.params[paramName]` sea un
 * ObjectId válido de MongoDB; responde HTTP 400 si el formato es incorrecto.
 *
 * @param {string} [paramName='id'] - Nombre del parámetro de ruta a validar.
 * @returns {import('express').RequestHandler}
 */
function mongoIdParam(paramName = 'id') {
  return (req, res, next) => {
    const raw = req.params[paramName];
    if (!raw || !mongoose.Types.ObjectId.isValid(raw)) {
      return res.status(400).json({ message: 'Identificador no válido' });
    }
    next();
  };
}

module.exports = { mongoIdParam };
