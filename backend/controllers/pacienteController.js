/**
 * @fileoverview Controlador de pacientes e historial clínico para Óptica Güzellik.
 * Administra el CRUD de pacientes, búsqueda segura por nombre o teléfono, desactivación
 * lógica (soft delete) y el registro de consultas optométricas en el expediente del paciente.
 */

const Paciente = require('../models/Paciente');
const { handleServerError } = require('../middleware/errorHandler');

/**
 * Escapa metacaracteres de expresiones regulares para prevenir errores de sintaxis
 * o ataques ReDoS cuando el término proviene de query strings.
 *
 * @param {string} s - Cadena de búsqueda original.
 * @returns {string} Cadena sanitizada para usarse en `$regex`.
 */
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Lista blanca de campos editables del paciente: evita inyección de operadores MongoDB
// ($set, $unset, $rename) y protege 'consultas', 'ventas' y 'activo', que tienen endpoints propios.
const CAMPOS_PACIENTE = ['nombre', 'telefono', 'direccion', 'edad', 'como_se_entero', 'observaciones'];

/**
 * Filtra el cuerpo de la petición conservando únicamente los campos permitidos
 * en `CAMPOS_PACIENTE` para prevenir asignación masiva (mass assignment).
 *
 * @param {Record<string, any>} body - Payload recibido en `req.body`.
 * @returns {Record<string, any>} Objeto sanitizado listo para persistir en Mongoose.
 */
function pickPacienteData(body) {
  const data = {};
  for (const campo of CAMPOS_PACIENTE) {
    if (body[campo] !== undefined) data[campo] = body[campo];
  }
  return data;
}

/**
 * Lista todos los pacientes registrados ordenados del más reciente al más antiguo.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
exports.getPacientes = async (req, res) => {
  try {
    const pacientes = await Paciente.find().sort({ fecha_registro: -1 });
    res.json(pacientes);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener pacientes');
  }
};

/**
 * Obtiene el expediente completo de un paciente por su ObjectId.
 *
 * @param {import('express').Request} req - Parámetro de ruta `id`.
 * @param {import('express').Response} res - Documento del paciente o 404 si no existe.
 */
exports.getPacienteById = async (req, res) => {
  try {
    const paciente = await Paciente.findById(req.params.id);
    if (!paciente) {
      return res.status(404).json({ message: 'Paciente no encontrado' });
    }
    res.json(paciente);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener el paciente');
  }
};

/**
 * Crea un nuevo registro de paciente aplicando filtrado estricto de campos permitidos.
 *
 * @param {import('express').Request} req - Datos del paciente en `req.body`.
 * @param {import('express').Response} res - Retorna 201 con el paciente creado o 400 ante errores de validación.
 */
exports.createPaciente = async (req, res) => {
  try {
    const paciente = new Paciente(pickPacienteData(req.body));
    const nuevoPaciente = await paciente.save();
    res.status(201).json(nuevoPaciente);
  } catch (error) {
    console.error('Error en createPaciente:', error);
    return res.status(400).json({ message: 'Datos de paciente no válidos' });
  }
};

/**
 * Actualiza los datos demográficos de un paciente existente ejecutando validadores del esquema.
 *
 * @param {import('express').Request} req - Parámetro `id` y campos permitidos en `req.body`.
 * @param {import('express').Response} res - Documento actualizado, 404 si no existe o 400 si falla la validación.
 */
exports.updatePaciente = async (req, res) => {
  try {
    const paciente = await Paciente.findByIdAndUpdate(
      req.params.id,
      pickPacienteData(req.body),
      { new: true, runValidators: true }
    );
    if (!paciente) {
      return res.status(404).json({ message: 'Paciente no encontrado' });
    }
    res.json(paciente);
  } catch (error) {
    console.error('Error en updatePaciente:', error);
    return res.status(400).json({ message: 'Datos de actualización no válidos' });
  }
};

/**
 * Realiza un borrado lógico (soft delete) marcando `activo: false` para preservar
 * la integridad referencial con consultas e historial de ventas.
 *
 * @param {import('express').Request} req - Parámetro `id`.
 * @param {import('express').Response} res
 */
exports.deletePaciente = async (req, res) => {
  try {
    const paciente = await Paciente.findByIdAndUpdate(
      req.params.id,
      { activo: false },
      { new: true }
    );
    if (!paciente) {
      return res.status(404).json({ message: 'Paciente no encontrado' });
    }
    res.json({ message: 'Paciente desactivado correctamente', paciente });
  } catch (error) {
    return handleServerError(res, error, 'Error al desactivar el paciente');
  }
};

/**
 * Busca hasta 20 pacientes activos cuyo nombre o teléfono coincida con el parámetro `q`.
 * Valida que `q` sea string para evitar inyección de objetos en la consulta MongoDB.
 *
 * @param {import('express').Request} req - Query param `q`.
 * @param {import('express').Response} res - Arreglo de coincidencias (vacío si `q` es inválido).
 */
exports.buscarPacientes = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || typeof q !== 'string') {
      return res.json([]);
    }
    const term = escapeRegex(q);
    const pacientes = await Paciente.find({
      $or: [
        { nombre: { $regex: term, $options: 'i' } },
        { telefono: { $regex: term, $options: 'i' } },
      ],
      activo: true
    }).limit(20);
    res.json(pacientes);
  } catch (error) {
    return handleServerError(res, error, 'Error en la búsqueda de pacientes');
  }
};

/**
 * Agrega una nueva consulta optométrica al arreglo `consultas` del expediente del paciente.
 * Requiere al menos `fecha`, `especialista` y `motivoConsulta`.
 *
 * @param {import('express').Request} req - Parámetro `id` y objeto consulta en `req.body`.
 * @param {import('express').Response} res - Expediente actualizado del paciente.
 */
exports.addConsulta = async (req, res) => {
  try {
    if (!req.body.fecha || !req.body.especialista || !req.body.motivoConsulta) {
      return res.status(400).json({ 
        message: 'Faltan campos requeridos en la consulta'
      });
    }
    
    const paciente = await Paciente.findById(req.params.id);
    if (!paciente) {
      return res.status(404).json({ message: 'Paciente no encontrado' });
    }
    
    paciente.consultas.push(req.body);
    await paciente.save();
    
    res.json(paciente);
  } catch (error) {
    console.error('Error en addConsulta:', error);
    return res.status(400).json({ message: 'Error al registrar la consulta' });
  }
};