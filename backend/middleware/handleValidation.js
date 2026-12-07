/**
 * @fileoverview Middleware de procesamiento de errores de `express-validator`
 * para estandarizar las respuestas HTTP 400 en los endpoints de Óptica Güzellik.
 */

const { validationResult } = require('express-validator');

/**
 * Inspecciona el resultado acumulado de los validadores de la ruta actual.
 * Si existen errores, corta la cadena y responde con HTTP 400 incluyendo el primer
 * mensaje legible y el listado estructurado `{ field, message }`; en caso contrario continúa.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const first = errors.array()[0];
    return res.status(400).json({
      message: first.msg || 'Datos de entrada inválidos',
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  next();
}

module.exports = { handleValidationErrors };
