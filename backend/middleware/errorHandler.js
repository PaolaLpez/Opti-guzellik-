/**
 * @fileoverview Manejo centralizado de errores HTTP y utilidades de respuesta segura
 * para el backend de Óptica Güzellik. Evita la fuga de stack traces, nombres de esquemas
 * o detalles internos de MongoDB hacia los clientes.
 */

/**
 * Middleware global de errores de Express (4 argumentos). Registra el error completo en
 * logs del servidor, traduce errores conocidos de Mongoose/MongoDB (ValidationError,
 * CastError y clave duplicada 11000) a respuestas 400 sanitizadas y devuelve un mensaje
 * genérico para fallos 5xx.
 *
 * @param {Error & { statusCode?: number, status?: number, code?: number }} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function errorHandler(err, req, res, next) {
  console.error(`[ERROR INTERNO] [${req.method} ${req.originalUrl}]:`, err);

  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err.statusCode || err.status || 500;

  if (err.name === 'ValidationError') {
    return res.status(400).json({
      message: 'Los datos proporcionados no cumplen con las validaciones requeridas.',
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      message: 'Formato de identificador o dato no válido.',
    });
  }

  if (err.code === 11000) {
    return res.status(400).json({
      message: 'Ya existe un registro con esos datos únicos.',
    });
  }

  return res.status(statusCode).json({
    message:
      statusCode >= 500
        ? 'Ocurrió un error interno en el servidor. Inténtelo más tarde.'
        : err.message || 'Error en la solicitud.',
  });
}

/**
 * Helper para bloques `catch` de controladores asíncronos que registra el error en
 * consola y responde con HTTP 500 y un mensaje controlado sin exponer detalles internos.
 *
 * @param {import('express').Response} res
 * @param {unknown} error - Excepción capturada.
 * @param {string} [customMessage='Error interno del servidor'] - Mensaje seguro para el cliente.
 * @returns {import('express').Response}
 */
function handleServerError(res, error, customMessage = 'Error interno del servidor') {
  console.error('[Error de Controlador]:', error);
  return res.status(500).json({ message: customMessage });
}

module.exports = { errorHandler, handleServerError };

