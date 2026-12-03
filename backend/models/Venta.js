/**
 * @fileoverview Modelo Mongoose de `Venta` y subesquemas de detalle comercial,
 * historial de estados y abonos para Óptica Güzellik. Emplea `Decimal128` para
 * precisión monetaria e incorpora un hook `pre('save')` que genera folios secuenciales
 * anuales (`V-YYYY-00001`).
 */

const mongoose = require('mongoose');

/** Subesquema de cada línea de producto vendida, incluyendo graduación y detalle de armazón. */
const itemVentaSchema = new mongoose.Schema({
  producto_id: { type: String, required: true },
  tipo: { type: String, required: true },
  nombre: { type: String, required: true },
  codigo: { type: String, required: true },
  cantidad: { type: Number, required: true, min: 1 },
  precio_unitario: { type: mongoose.Schema.Types.Decimal128, required: true },
  descuento: { type: mongoose.Schema.Types.Decimal128, default: 0 },
  subtotal: { type: mongoose.Schema.Types.Decimal128, required: true },
  graduacion: {
    od: { esfera: String, cilindro: String, eje: String, adicion: String },
    oi: { esfera: String, cilindro: String, eje: String, adicion: String }
  },
  armazon_detalle: {
    color: String,
    medidas: String,
    costo_armazon: Number
  }
}, { _id: true });

/** Subesquema de bitácora de transiciones de estado del pedido. */
const historialEstadoSchema = new mongoose.Schema({
  estado: { type: String, required: true },
  fecha: { type: Date, default: Date.now },
  nota: String,
  actualizado_por: String
}, { _id: true });

/** Subesquema de abonos parciales o totales aplicados al saldo pendiente de la venta. */
const abonoSchema = new mongoose.Schema({
  monto: { type: Number, required: true },
  fecha: { type: Date, default: Date.now },
  forma_pago: { type: String, enum: ['efectivo', 'tarjeta', 'transferencia'] },
  registrado_por: String,
  nota: String
}, { _id: true });

/**
 * Esquema principal de `Venta` con folio único, datos del vendedor y paciente,
 * totales en `Decimal128`, desglose de pago mixto, trazabilidad de estados/abonos,
 * facturación y notificaciones.
 */
const ventaSchema = new mongoose.Schema({
  folio: { type: String, unique: true },
  fecha: { type: Date, default: Date.now },
  vendedor: { type: String, required: true },
  vendedor_id: { type: String },
  
  paciente_id: { type: String },
  paciente_nombre: { type: String },
  paciente_telefono: { type: String },
  
  consulta_id: { type: String },
  
  productos: [itemVentaSchema],
  
  subtotal: { type: mongoose.Schema.Types.Decimal128, required: true },
  descuento_total: { type: mongoose.Schema.Types.Decimal128, default: 0 },
  total: { type: mongoose.Schema.Types.Decimal128, required: true },
  
  anticipo: { type: mongoose.Schema.Types.Decimal128, default: 0 },
  saldo_pendiente: { type: mongoose.Schema.Types.Decimal128, default: 0 },
  fecha_limite_pago: Date,
  
  forma_pago: { type: String, enum: ['efectivo', 'tarjeta', 'transferencia', 'mixto'], required: true },
  detalle_pago_mixto: {
    efectivo: mongoose.Schema.Types.Decimal128,
    tarjeta: mongoose.Schema.Types.Decimal128,
    transferencia: mongoose.Schema.Types.Decimal128
  },
  
  fecha_entrega: Date,
  estado: { 
    type: String, 
    enum: ['por_enviar', 'laboratorio', 'garantia', 'cortesia', 'reproceso', 'listo_entrega', 'entregado', 'cancelado'],
    default: 'por_enviar'
  },
  
  historial_estados: [historialEstadoSchema],
  
  historial_abonos: [abonoSchema],
  
  factura: {
    requiere_factura: { type: Boolean, default: false },
    rfc: String,
    razon_social: String,
    cfdi: String,
    fecha_facturacion: Date,
    archivo_pdf: String
  },
  
  notificaciones: {
    whatsapp_enviado: { type: Boolean, default: false },
    whatsapp_fecha: Date,
    email_enviado: { type: Boolean, default: false },
    email_fecha: Date
  },
  
  notas: String,
  
  activo: { type: Boolean, default: true }
}, { 
  timestamps: { createdAt: 'fecha_creacion', updatedAt: 'fecha_actualizacion' }
});

/**
 * Hook pre-guardado que asigna automáticamente un folio único con formato
 * `V-<AÑO>-<CONSECUTIVO_5_DIGITOS>` al crear un documento nuevo.
 */
ventaSchema.pre('save', async function(next) {
  if (this.isNew) {
    const year = new Date().getFullYear();
    const count = await mongoose.model('Venta').countDocuments();
    this.folio = `V-${year}-${(count + 1).toString().padStart(5, '0')}`;
  }
  next();
});

module.exports = mongoose.model('Venta', ventaSchema);