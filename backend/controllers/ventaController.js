/**
 * @fileoverview Controlador del ciclo de vida de ventas e inventario para Óptica Güzellik.
 * Administra consultas de ventas, creación con validación previa de stock e integridad
 * aritmética de importes, descuento y reversión de inventario, transiciones de estado con
 * bitácora, registro de abonos compatibles con `Decimal128` y consultas por paciente.
 */

const Venta = require('../models/Venta');
const Producto = require('../models/Producto');
const mongoose = require('mongoose');
const { handleServerError } = require('../middleware/errorHandler');

/**
 * Obtiene todas las ventas activas ordenadas de la más reciente a la más antigua,
 * poblando datos básicos del vendedor y del paciente asociado.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
exports.getVentas = async (req, res) => {
  try {
    const ventas = await Venta.find({ activo: true })
      .sort({ fecha: -1 })
      .populate('vendedor_id', 'nombre')
      .populate('paciente_id', 'nombre telefono');
    
    res.json(ventas);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener ventas');
  }
};

/**
 * Filtra las ventas activas comprendidas entre las fechas `inicio` y `fin` (inclusive).
 *
 * @param {import('express').Request} req - Query params requeridos: `inicio` y `fin`.
 * @param {import('express').Response} res
 */
exports.getVentasByFecha = async (req, res) => {
  try {
    const { inicio, fin } = req.query;
    
    if (!inicio || !fin) {
      return res.status(400).json({ message: 'Se requieren fechas de inicio y fin' });
    }
    
    const fechaInicio = new Date(inicio);
    const fechaFin = new Date(fin);
    fechaFin.setHours(23, 59, 59, 999);
    
    const ventas = await Venta.find({
      fecha: { $gte: fechaInicio, $lte: fechaFin },
      activo: true
    }).sort({ fecha: -1 });
    
    res.json(ventas);
  } catch (error) {
    return handleServerError(res, error, 'Error al filtrar ventas por fecha');
  }
};

/**
 * Obtiene el detalle completo de una venta por su ObjectId con referencias pobladas.
 *
 * @param {import('express').Request} req - Parámetro de ruta `id`.
 * @param {import('express').Response} res
 */
exports.getVentaById = async (req, res) => {
  try {
    const venta = await Venta.findById(req.params.id)
      .populate('vendedor_id', 'nombre')
      .populate('paciente_id', 'nombre telefono');
    
    if (!venta) {
      return res.status(404).json({ message: 'Venta no encontrada' });
    }
    
    res.json(venta);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener la venta');
  }
};

/**
 * Registra una nueva venta validando previamente stock de cada línea y consistencia
 * aritmética de subtotales, descuentos y total (con tolerancia de redondeo).
 * Tras persistir la venta, descuenta el inventario con `$inc` y vincula la venta al
 * historial del paciente si se proporcionó `paciente_id`.
 *
 * @param {import('express').Request} req - Payload completo de la venta y sus productos.
 * @param {import('express').Response} res - Retorna 201 con la venta creada o 400/404 ante validaciones fallidas.
 */
exports.createVenta = async (req, res) => {
  try {
    
    if (!req.body.productos || req.body.productos.length === 0) {
      return res.status(400).json({ message: 'La venta debe tener al menos un producto' });
    }

    if (req.body.paciente_id != null && req.body.paciente_id !== '') {
      if (!mongoose.Types.ObjectId.isValid(req.body.paciente_id)) {
        return res.status(400).json({ message: 'paciente_id inválido' });
      }
    }
    
    // Validación previa de stock para todas las líneas antes de crear la venta o descontar inventario.
    const productosAActualizar = [];
    
    for (const item of req.body.productos) {
      if (!item.producto_id || !mongoose.Types.ObjectId.isValid(item.producto_id)) {
        return res.status(400).json({ message: 'producto_id inválido en una línea de la venta' });
      }
      
      const producto = await Producto.findById(item.producto_id);
      if (!producto) {
        return res.status(404).json({ 
          message: `Producto ${item.nombre} no encontrado` 
        });
      }
      
      const stockActual = producto.stock;
      
      if (stockActual < item.cantidad) {
        return res.status(400).json({ 
          message: `Stock insuficiente para ${item.nombre}. Disponible: ${stockActual}, Solicitado: ${item.cantidad}` 
        });
      }
      
      productosAActualizar.push({
        id: item.producto_id,
        nombre: producto.nombre,
        stockActual: stockActual,
        cantidad: item.cantidad,
        nuevoStock: stockActual - item.cantidad
      });
    }
    
    // Normaliza valores numéricos provenientes de JSON, strings o objetos Decimal128.
    const numVal = (v) => {
      if (v == null || v === '') return 0;
      if (typeof v === 'number') return v;
      if (typeof v === 'string') return parseFloat(v) || 0;
      if (v.$numberDecimal != null) return parseFloat(v.$numberDecimal) || 0;
      if (typeof v.toString === 'function') return parseFloat(v.toString()) || 0;
      return 0;
    };

    // Verifica integridad financiera por línea y totales generales para prevenir manipulación de precios.
    let sumaBruta = 0;
    let sumaDescuentosLinea = 0;
    for (const item of req.body.productos) {
      const pu = numVal(item.precio_unitario);
      const cant = parseInt(item.cantidad, 10) || 0;
      const desc = numVal(item.descuento);
      const sub = numVal(item.subtotal);
      const bruto = pu * cant;
      sumaBruta += bruto;
      sumaDescuentosLinea += desc;
      if (desc < 0 || desc > bruto + 0.02) {
        return res.status(400).json({
          message: `Descuento inválido para ${item.nombre || 'producto'} (máx. ${bruto.toFixed(2)})`
        });
      }
      const esperado = bruto - desc;
      if (Math.abs(sub - esperado) > 0.02) {
        return res.status(400).json({
          message: `Subtotal inconsistente para ${item.nombre || 'producto'}`
        });
      }
    }

    const subtotalReq = numVal(req.body.subtotal);
    const descTotalReq = numVal(req.body.descuento_total);
    const totalReq = numVal(req.body.total);
    if (Math.abs(subtotalReq - sumaBruta) > 0.05) {
      return res.status(400).json({ message: 'Subtotal de venta no coincide con la suma de productos' });
    }
    if (Math.abs(descTotalReq - sumaDescuentosLinea) > 0.05) {
      return res.status(400).json({ message: 'Descuento total no coincide con la suma de descuentos por línea' });
    }
    if (Math.abs(totalReq - (sumaBruta - descTotalReq)) > 0.05) {
      return res.status(400).json({ message: 'Total de venta incorrecto' });
    }

    const ventaData = {
      fecha: req.body.fecha || new Date(),
      vendedor: req.body.vendedor,
      vendedor_id: req.body.vendedor_id,
      paciente_id: req.body.paciente_id || null,
      paciente_nombre: req.body.paciente_nombre || null,
      paciente_telefono: req.body.paciente_telefono || null,
      productos: req.body.productos,
      subtotal: req.body.subtotal,
      descuento_total: req.body.descuento_total || 0,
      total: req.body.total,
      anticipo: req.body.anticipo || 0,
      saldo_pendiente: (req.body.total || 0) - (req.body.anticipo || 0),
      forma_pago: req.body.forma_pago,
      detalle_pago_mixto: req.body.detalle_pago_mixto || null,
      fecha_entrega: req.body.fecha_entrega || null,
      estado: req.body.estado || 'por_enviar',
      notas: req.body.notas || '',
      activo: true
    };
    
    if (ventaData.saldo_pendiente < 0) ventaData.saldo_pendiente = 0;
    
    ventaData.historial_estados = [{
      estado: ventaData.estado,
      fecha: new Date(),
      nota: 'Venta registrada',
      actualizado_por: req.body.vendedor || 'Sistema'
    }];
    

    const venta = new Venta(ventaData);
    await venta.save();
    
    // Descuento atómico de inventario por cada producto confirmado en la venta.
    for (const item of productosAActualizar) {
      await Producto.findByIdAndUpdate(
        item.id,
        { $inc: { stock: -item.cantidad } }
      );
    }
    
    if (req.body.paciente_id) {
      const Paciente = require('../models/Paciente');
      await Paciente.findByIdAndUpdate(
        req.body.paciente_id,
        { $push: { ventas: venta._id } }
      );
    }
    
    res.status(201).json(venta);
    
  } catch (error) {
    if (error.name === 'MongoServerError' && error.code === 121) {
      return res.status(400).json({ 
        message: 'Error de validación de datos. Verifica que todos los campos requeridos estén presentes.',
      });
    }
    
    if (error.name === 'ValidationError') {
      return res.status(400).json({ 
        message: 'Error de validación en los datos de la venta'
      });
    }
    
    console.error('Error en createVenta:', error);
    return res.status(400).json({ message: 'No se pudo registrar la venta. Verifique los datos.' });
  }
};

/**
 * Actualiza el estado operativo de una venta validando contra la lista blanca de
 * estados permitidos y registra el cambio en `historial_estados` con nota acotada.
 *
 * @param {import('express').Request} req - Parámetro `id` y cuerpo `{ estado, nota }`.
 * @param {import('express').Response} res
 */
exports.updateEstado = async (req, res) => {
  try {
    const { estado, nota } = req.body;
    const { id } = req.params;

    const estadosPermitidos = [
      'por_enviar',
      'laboratorio',
      'garantia',
      'cortesia',
      'reproceso',
      'listo_entrega',
      'entregado',
      'cancelado',
    ];
    if (!estado || !estadosPermitidos.includes(estado)) {
      return res.status(400).json({ message: 'Estado no válido' });
    }
    const notaSegura =
      typeof nota === 'string' ? nota.trim().slice(0, 500) : '';
    
    const venta = await Venta.findById(id);
    if (!venta) {
      return res.status(404).json({ message: 'Venta no encontrada' });
    }
    
    venta.estado = estado;
    venta.historial_estados.push({
      estado,
      nota: notaSegura || `Estado actualizado a ${estado}`,
      actualizado_por: req.user?.nombre || 'Sistema'
    });
    
    await venta.save();
    
    res.json(venta);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

/**
 * Incrementa el anticipo de una venta y recalcula su saldo pendiente. Si el saldo queda
 * cubierto y la venta está en `por_enviar`, avanza automáticamente a `listo_entrega`.
 *
 * @param {import('express').Request} req - Parámetro `id` y cuerpo `{ anticipo }`.
 * @param {import('express').Response} res
 */
exports.updatePago = async (req, res) => {
  try {
    const { anticipo } = req.body;
    const { id } = req.params;
    
    const venta = await Venta.findById(id);
    if (!venta) {
      return res.status(404).json({ message: 'Venta no encontrada' });
    }
    
    venta.anticipo += anticipo;
    venta.saldo_pendiente = venta.total - venta.anticipo;
    
    if (venta.saldo_pendiente <= 0) {
      venta.saldo_pendiente = 0;
      if (venta.estado === 'por_enviar') {
        venta.estado = 'listo_entrega';
      }
    }
    
    await venta.save();
    
    res.json(venta);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

/**
 * Cancela una venta marcándola inactiva (`activo: false`, `estado: 'cancelado'`),
 * devuelve las cantidades vendidas al stock de cada producto y añade el registro
 * correspondiente en `historial_estados`.
 *
 * @param {import('express').Request} req - Parámetro `id`.
 * @param {import('express').Response} res
 */
exports.cancelarVenta = async (req, res) => {
  try {
    const { id } = req.params;
    
    const venta = await Venta.findById(id);
    if (!venta) {
      return res.status(404).json({ message: 'Venta no encontrada' });
    }
    
    // Reversión de inventario para todas las líneas de la venta cancelada.
    for (const item of venta.productos) {
      await Producto.findByIdAndUpdate(
        item.producto_id,
        { $inc: { stock: item.cantidad } }
      );
    }
    
    venta.activo = false;
    venta.estado = 'cancelado';
    venta.historial_estados.push({
      estado: 'cancelado',
      nota: 'Venta cancelada',
      actualizado_por: req.user?.nombre || 'Sistema'
    });
    
    await venta.save();
    
    res.json({ message: 'Venta cancelada correctamente', venta });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

/**
 * Registra un abono parcial o total en `historial_abonos` manejando de forma segura
 * campos `Decimal128`. Impide abonos mayores al saldo pendiente y, al liquidar la deuda,
 * transiciona automáticamente de `por_enviar` a `listo_entrega` dejando bitácora.
 *
 * @param {import('express').Request} req - Parámetro `id` y cuerpo `{ monto, forma_pago, nota }`.
 * @param {import('express').Response} res
 */
exports.registrarAbono = async (req, res) => {
  try {
    const { monto, forma_pago, nota } = req.body;
    const { id } = req.params;

    let montoNum;
    if (typeof monto === 'number') {
      montoNum = monto;
    } else if (typeof monto === 'string') {
      montoNum = parseFloat(monto);
    } else {
      return res.status(400).json({ message: 'Monto inválido' });
    }
    
    if (isNaN(montoNum) || montoNum <= 0) {
      return res.status(400).json({ message: 'Monto inválido' });
    }
    
    const venta = await Venta.findById(id);
    if (!venta) {
      return res.status(404).json({ message: 'Venta no encontrada' });
    }
    
    // Conversión explícita de Decimal128 a número para evitar concatenaciones o NaN al recalcular saldos.
    const anticipoActual = parseFloat(venta.anticipo.toString());
    const saldoActual = parseFloat(venta.saldo_pendiente.toString());
    const totalVenta = parseFloat(venta.total.toString());
    
    if (saldoActual < montoNum) {
      return res.status(400).json({ 
        message: `El saldo pendiente es ${saldoActual}. No se puede abonar más de lo debido.` 
      });
    }
    
    const abono = {
      monto: montoNum,
      forma_pago: forma_pago || 'efectivo',
      registrado_por: req.user?.nombre || 'Sistema',
      nota: nota || '',
      fecha: new Date()
    };
    
    if (!venta.historial_abonos) {
      venta.historial_abonos = [];
    }
    venta.historial_abonos.push(abono);
    
    const nuevoAnticipo = anticipoActual + montoNum;
    const nuevoSaldo = totalVenta - nuevoAnticipo;

    venta.anticipo = nuevoAnticipo;
    venta.saldo_pendiente = nuevoSaldo < 0 ? 0 : nuevoSaldo;
    
    if (venta.saldo_pendiente <= 0) {
      venta.saldo_pendiente = 0;
      if (venta.estado === 'por_enviar') {
        venta.estado = 'listo_entrega';
        venta.historial_estados.push({
          estado: 'listo_entrega',
          nota: 'Pago completado automáticamente',
          actualizado_por: req.user?.nombre || 'Sistema'
        });
      }
    }
    
    await venta.save();
    
    res.json(venta);
    
  } catch (error) {
    console.error('Error en registrarAbono:', error);
    return res.status(400).json({ message: 'Error al registrar el abono' });
  }
};

/**
 * Obtiene únicamente el arreglo `historial_abonos` de una venta específica.
 *
 * @param {import('express').Request} req - Parámetro `id`.
 * @param {import('express').Response} res
 */
exports.getHistorialAbonos = async (req, res) => {
  try {
    const { id } = req.params;
    const venta = await Venta.findById(id).select('historial_abonos');
    
    if (!venta) {
      return res.status(404).json({ message: 'Venta no encontrada' });
    }
    
    res.json(venta.historial_abonos || []);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener abonos');
  }
};

/**
 * Lista todas las ventas activas asociadas a un paciente específico ordenadas por fecha descendente.
 *
 * @param {import('express').Request} req - Parámetro `pacienteId`.
 * @param {import('express').Response} res
 */
exports.getVentasByPaciente = async (req, res) => {
  try {
    const { pacienteId } = req.params;
    
    const ventas = await Venta.find({ 
      paciente_id: pacienteId,
      activo: true 
    }).sort({ fecha: -1 });
    
    res.json(ventas);
  } catch (error) {
    return handleServerError(res, error, 'Error al consultar ventas del paciente');
  }
};