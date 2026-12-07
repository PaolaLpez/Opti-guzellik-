/**
 * @fileoverview Modelo Mongoose de `Paciente` y subesquemas de historial clínico optométrico
 * para Óptica Güzellik. Modela tanto datos demográficos y vínculos con ventas como el
 * expediente embebido de consultas iniciales, revisiones y evaluaciones pediátricas.
 */

const mongoose = require('mongoose');

/** Subesquema de síntomas oculares generales reportados en consulta de adulto. */
const sintomasSchema = new mongoose.Schema({
  enrojecimiento: { type: Boolean, default: false },
  dificultadNoche: { type: Boolean, default: false },
  comezon: { type: Boolean, default: false },
  molestiaSol: { type: Boolean, default: false },
  sensibilidadLuzArtificial: { type: Boolean, default: false },
  lagrimeo: { type: Boolean, default: false },
  malEnfoqueLejos: { type: Boolean, default: false },
  malEnfoqueCerca: { type: Boolean, default: false },
  molestiasComputadora: { type: Boolean, default: false },
  lagana: { type: Boolean, default: false },
  otros: String
}, { _id: false });

/** Subesquema de antecedentes médicos personales y uso previo de corrección óptica. */
const antecedentesSchema = new mongoose.Schema({
  alergias: { type: Boolean, default: false },
  especificacionAlergias: String,
  lenteOftalmico: { type: Boolean, default: false },
  lenteContacto: { type: Boolean, default: false },
  diabetico: { type: Boolean, default: false },
  hipertension: { type: Boolean, default: false },
  hipotension: { type: Boolean, default: false },
  tiroides: { type: Boolean, default: false },
  ultimaValoracion: String
}, { _id: false });

/** Subesquema de tabla completa de Agudeza Visual (lejana, cercana, con/sin lentes y estenopeica). */
const avTablaSchema = new mongoose.Schema({
  lejana: { od: String, oi: String },
  cerca: { od: String, oi: String },
  otro: String,
  sin_lentes: { od: String, oi: String, ao: String },
  con_lentes: { od: String, oi: String, ao: String },
  estenopeica: { od: String, oi: String }
}, { _id: false });

/** Subesquema compacto de Agudeza Visual utilizado en formularios de revisión. */
const agudezaVisualSchema = new mongoose.Schema({
  sin_lentes: { od: String, oi: String, ao: String },
  con_lentes: { od: String, oi: String, ao: String },
  estenopeica: { od: String, oi: String }
}, { _id: false });

/** Subesquema de prescripción (RX) anterior para ojo derecho (OD) e izquierdo (OI). */
const rxAnteriorSchema = new mongoose.Schema({
  od: {
    esf: String,
    cil: String,
    eje: String,
    add: String,
    av: String,
    dnp: String
  },
  oi: {
    esf: String,
    cil: String,
    eje: String,
    add: String,
    av: String,
    dnp: String
  }
}, { _id: false });

/** Subesquema de síntomas específicos para consultas optométricas infantiles. */
const sintomasInfanteSchema = new mongoose.Schema({
  enrojecimiento: { type: Boolean, default: false },
  comezon: { type: Boolean, default: false },
  dolorCabeza: { type: Boolean, default: false },
  lagrimeoArdor: { type: Boolean, default: false },
  pierdeEquilibrio: { type: Boolean, default: false },
  tropieza: { type: Boolean, default: false },
  acercaObjetos: { type: Boolean, default: false },
  chocaObjetos: { type: Boolean, default: false },
  natural: { type: Boolean, default: false },
  entrecierraOjos: { type: Boolean, default: false },
  escrituraIrregular: { type: Boolean, default: false },
  desempenoEscolar: { type: Boolean, default: false },
  noSintomas: { type: Boolean, default: false },
  cesarea: { type: Boolean, default: false },
  otros: String
}, { _id: false });

/** Subesquema de antecedentes clínicos específicos para pacientes infantiles. */
const antecedentesInfanteSchema = new mongoose.Schema({
  diabetico: { type: Boolean, default: false },
  hipertenso: { type: Boolean, default: false },
  alergias: { type: Boolean, default: false },
  enfermedadesCronicas: { type: Boolean, default: false },
  especifiqueAlergias: String
}, { _id: false });

/** Subesquema para resultados de prueba Cover Test (visión lejana y cercana). */
const coverTestSchema = new mongoose.Schema({
  lejos: String,
  cerca: String
}, { _id: false });

/** Subesquema para observaciones de salud ocular por ojo (OD/OI). */
const saludOcularSchema = new mongoose.Schema({
  od: String,
  oi: String
}, { _id: false });

/** Subesquema para hallazgos de oftalmoscopía por ojo (OD/OI). */
const oftalmoscopiaSchema = new mongoose.Schema({
  od: String,
  oi: String
}, { _id: false });

/** Subesquema para refracción subjetiva (esfera, cilindro, eje, adición y AV) por ojo. */
const subjetivoSchema = new mongoose.Schema({
  od: {
    esf: String,
    cil: String,
    eje: String,
    add: String,
    av: String
  },
  oi: {
    esf: String,
    cil: String,
    eje: String,
    add: String,
    av: String
  }
}, { _id: false });

/** Subesquema de Distancia Nasopupilar (DNP) y altura de oblea por ojo. */
const dnpAlturaSchema = new mongoose.Schema({
  od: { dnp: String, altura: String },
  oi: { dnp: String, altura: String }
}, { _id: false });

/** Subesquema de graduación final prescrita (RX Final) para OD y OI. */
const rxFinalSchema = new mongoose.Schema({
  od: {
    esf: String,
    cil: String,
    eje: String,
    add: String,
    av: String,
    dnp: String
  },
  oi: {
    esf: String,
    cil: String,
    eje: String,
    add: String,
    av: String,
    dnp: String
  }
}, { _id: false });

/**
 * Subesquema principal de consulta optométrica embebida en el expediente del paciente.
 * Soporta consultas de adultos, revisiones (`esRevision`) y consultas pediátricas (`tipoPaciente: 'infante'`).
 */
const consultaSchema = new mongoose.Schema({
  fecha: { type: Date, default: Date.now },
  especialista: String,
  motivoConsulta: String,
  
  tipoPaciente: { type: String, enum: ['adulto', 'infante'], default: 'adulto' },
  
  sintomas: sintomasSchema,
  
  antecedentes: antecedentesSchema,
  
  avTabla: avTablaSchema,
  rxAnterior: rxAnteriorSchema,
  coverTest: coverTestSchema,
  movimientosOculares: String,
  saludOcular: saludOcularSchema,
  oftalmoscopia: oftalmoscopiaSchema,
  subjetivo: subjetivoSchema,
  dnpAltura: dnpAlturaSchema,
  puntosWorth: String,
  rxFinal: rxFinalSchema,
  
  diagnostico: String,
  recomendaciones: String,
  notasAdicionales: String,
  productosRecetados: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Producto' }],

  esRevision: { type: Boolean, default: false },
  agudezaVisual: agudezaVisualSchema,

  // Campos específicos de la evaluación optométrica infantil
  padreTutor: String,
  edad: Number,
  telefono: String,
  sexo: { type: String, enum: ['masculino', 'femenino'] },
  anioEscolar: String,
  sintomasInfante: sintomasInfanteSchema,
  tipoParto: String,
  complicaciones: String,
  estrabismoFamiliar: Boolean,
  lazoFamiliar: String,
  golpeOjos: Boolean,
  especifiqueGolpe: String,
  antecedentesInfante: antecedentesInfanteSchema,
  ultimoExamen: String,
  equilibrioPie: String,
  requiereTerapia: String,
  tratamientoPatologia: String
});

/**
 * Esquema principal de `Paciente` con datos de contacto, expediente de consultas
 * embebidas, referencias a ventas asociadas y bandera `activo` para borrado lógico.
 */
const pacienteSchema = new mongoose.Schema({
  fecha_registro: { type: Date, default: Date.now },
  nombre: { type: String, required: true },
  telefono: { type: String, required: true },
  direccion: String,
  edad: Number,
  como_se_entero: String,
  observaciones: String,
  consultas: [consultaSchema],
  ventas: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Venta' }],
  activo: { type: Boolean, default: true }
});

module.exports = mongoose.model('Paciente', pacienteSchema);