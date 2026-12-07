/**
 * @fileoverview Controlador de reportes analíticos y métricas operativas para Óptica Güzellik.
 * Calcula resúmenes de ventas por período y forma de pago, corte diario, ranking de productos
 * más vendidos, alertas de stock bajo, desempeño por vendedor y KPIs del dashboard.
 */

const Venta = require('../models/Venta');
const Producto = require('../models/Producto');
const Usuario = require('../models/User');
const { handleServerError } = require('../middleware/errorHandler');

/**
 * Calcula el resumen financiero de ventas contabilizadas en un rango de fechas,
 * desglosando montos por efectivo, tarjeta y transferencia (incluyendo pagos mixtos)
 * y convirtiendo valores `Decimal128` de MongoDB a flotantes de JS.
 *
 * @param {import('express').Request} req - Query params `inicio` y `fin`.
 * @param {import('express').Response} res - Objeto con totales, conteo y ticket promedio.
 */
exports.getResumenVentas = async (req, res) => {
  try {
    const { inicio, fin } = req.query;
    
    const fechaInicio = new Date(inicio);
    const fechaFin = new Date(fin);
    fechaFin.setHours(23, 59, 59, 999);
    
    // Solo se contabilizan ventas en estados operativos válidos (excluye canceladas y por_enviar/laboratorio).
    const estadosContabilizados = ['entregado', 'listo_entrega', 'garantia', 'cortesia', 'reproceso'];
    const ventas = await Venta.find({
      fecha: { $gte: fechaInicio, $lte: fechaFin },
      estado: { $in: estadosContabilizados }
    });

    let totalVentas = 0;
    let efectivo = 0;
    let tarjeta = 0;
    let transferencia = 0;

    ventas.forEach(venta => {
      const total = parseFloat(venta.total.toString());
      totalVentas += total;
      
      switch (venta.forma_pago) {
        case 'efectivo':
          efectivo += total;
          break;
        case 'tarjeta':
          tarjeta += total;
          break;
        case 'transferencia':
          transferencia += total;
          break;
        case 'mixto':
          if (venta.detalle_pago_mixto) {
            efectivo += parseFloat(venta.detalle_pago_mixto.efectivo?.toString() || 0);
            tarjeta += parseFloat(venta.detalle_pago_mixto.tarjeta?.toString() || 0);
            transferencia += parseFloat(venta.detalle_pago_mixto.transferencia?.toString() || 0);
          }
          break;
      }
    });

    const cantidadVentas = ventas.length;
    const promedioVenta = cantidadVentas > 0 ? totalVentas / cantidadVentas : 0;

    res.json({
      totalVentas,
      cantidadVentas,
      efectivo,
      tarjeta,
      transferencia,
      promedioVenta
    });
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener resumen de ventas');
  }
};

/**
 * Obtiene las ventas activas registradas durante el día natural actual,
 * proyectando los campos resumidos para el corte diario en el frontend.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
exports.getVentasDelDia = async (req, res) => {
  try {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    
    const manana = new Date(hoy);
    manana.setDate(manana.getDate() + 1);

    const ventas = await Venta.find({
      fecha: { $gte: hoy, $lt: manana },
      activo: true
    }).sort({ fecha: -1 });

    const ventasFormateadas = ventas.map(venta => ({
      _id: venta._id,
      fecha: venta.fecha,
      vendedor: venta.vendedor,
      total: parseFloat(venta.total.toString()),
      cantidadProductos: venta.productos.length,
      forma_pago: venta.forma_pago,
      estado: venta.estado
    }));
    
    res.json(ventasFormateadas);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener ventas del día');
  }
};

/**
 * Agrupa las líneas de ventas contabilizadas en un rango de fechas para retornar
 * el ranking de productos más vendidos ordenados por unidades vendidas.
 *
 * @param {import('express').Request} req - Query params `inicio`, `fin` y `limite` (por defecto 10).
 * @param {import('express').Response} res
 */
exports.getProductosMasVendidos = async (req, res) => {
  try {
    const { inicio, fin, limite = 10 } = req.query;
    
    const fechaInicio = new Date(inicio);
    const fechaFin = new Date(fin);
    fechaFin.setHours(23, 59, 59, 999);

    const ventas = await Venta.find({
      fecha: { $gte: fechaInicio, $lte: fechaFin },
      estado: { $in: ['entregado', 'listo_entrega', 'garantia', 'cortesia', 'reproceso'] }
    });

    const productosMap = new Map();

    ventas.forEach(venta => {
      venta.productos.forEach(item => {
        const productoId = item.producto_id.toString();
        if (!productosMap.has(productoId)) {
          productosMap.set(productoId, {
            _id: productoId,
            nombre: item.nombre,
            tipo: item.tipo,
            cantidad: 0,
            total: 0
          });
        }
        const prod = productosMap.get(productoId);
        prod.cantidad += item.cantidad;
        prod.total += parseFloat(item.subtotal.toString());
      });
    });

    const productosTop = Array.from(productosMap.values())
      .sort((a, b) => b.cantidad - a.cantidad)
      .slice(0, parseInt(limite));

    res.json(productosTop);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener productos más vendidos');
  }
};

/**
 * Retorna una lista resumida de productos activos cuyo stock actual es menor o igual
 * al `stock_minimo` configurado.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
exports.getProductosBajoStock = async (req, res) => {
  try {
    const productos = await Producto.find({
      $expr: { $lte: ['$stock', '$stock_minimo'] },
      activo: true
    }).select('nombre codigo stock stock_minimo');

    res.json(productos);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener productos con stock bajo');
  }
};

/**
 * Ejecuta un pipeline de agregación en MongoDB para sumar el monto total vendido
 * por cada vendedor en un período dado, ordenado de mayor a menor.
 *
 * @param {import('express').Request} req - Query params `inicio` y `fin`.
 * @param {import('express').Response} res - Mapa `{ [nombreVendedor]: totalVendido }`.
 */
exports.getVentasPorEmpleado = async (req, res) => {
  try {
    const { inicio, fin } = req.query;
    
    const fechaInicio = new Date(inicio);
    const fechaFin = new Date(fin);
    fechaFin.setHours(23, 59, 59, 999);

    const ventas = await Venta.aggregate([
      {
        $match: {
          fecha: { $gte: fechaInicio, $lte: fechaFin },
          estado: { $in: ['entregado', 'listo_entrega', 'garantia', 'cortesia', 'reproceso'] }
        }
      },
      {
        $group: {
          _id: '$vendedor',
          total: { $sum: { $toDouble: '$total' } },
          cantidad: { $sum: 1 }
        }
      },
      {
        $sort: { total: -1 }
      }
    ]);

    const resultado = {};
    ventas.forEach(item => {
      if (item._id) {
        resultado[item._id] = item.total;
      }
    });

    res.json(resultado);
  } catch (error) {
    return handleServerError(res, error, 'Error al calcular ventas por empleado');
  }
};

/**
 * Consulta ventas activas con filtros combinables de fecha, estado y vendedor,
 * normalizando importes `Decimal128` a números para consumo directo en tablas y reportes.
 *
 * @param {import('express').Request} req - Query params opcionales: `inicio`, `fin`, `estado`, `vendedor`.
 * @param {import('express').Response} res
 */
exports.getVentas = async (req, res) => {
  try {
    const { inicio, fin, estado, vendedor } = req.query;
    const filtro = { activo: true };
    
    if (inicio && fin) {
      const fechaInicio = new Date(inicio);
      const fechaFin = new Date(fin);
      fechaFin.setHours(23, 59, 59, 999);
      filtro.fecha = { $gte: fechaInicio, $lte: fechaFin };
    }
    
    if (estado) {
      filtro.estado = estado;
    }
    
    if (vendedor) {
      filtro.vendedor = vendedor;
    }
    
    const ventas = await Venta.find(filtro)
      .sort({ fecha: -1 })
      .populate('vendedor_id', 'nombre')
      .populate('paciente_id', 'nombre telefono');
    
    const ventasFormateadas = ventas.map(venta => ({
      _id: venta._id,
      folio: venta.folio,
      fecha: venta.fecha,
      vendedor: venta.vendedor,
      paciente_nombre: venta.paciente_nombre,
      total: parseFloat(venta.total.toString()),
      anticipo: parseFloat(venta.anticipo.toString()),
      saldo_pendiente: parseFloat(venta.saldo_pendiente.toString()),
      forma_pago: venta.forma_pago,
      estado: venta.estado,
      productos: venta.productos.map(p => ({
        nombre: p.nombre,
        cantidad: p.cantidad,
        subtotal: parseFloat(p.subtotal.toString())
      }))
    }));
    
    res.json(ventasFormateadas);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener ventas');
  }
};

/**
 * Consolida los indicadores clave (KPIs) del dashboard principal: ventas y montos del día
 * y del mes en curso, alertas de stock bajo, total de pacientes activos y pedidos pendientes.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
exports.getDashboardStats = async (req, res) => {
  try {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    
    const manana = new Date(hoy);
    manana.setDate(manana.getDate() + 1);
    
    const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
    finMes.setHours(23, 59, 59, 999);
    
    const ventasHoy = await Venta.find({
      fecha: { $gte: hoy, $lt: manana },
      estado: { $in: ['entregado', 'listo_entrega', 'garantia', 'cortesia', 'reproceso'] }
    });
    
    let totalHoy = 0;
    ventasHoy.forEach(v => { totalHoy += parseFloat(v.total.toString()); });
    
    const ventasMes = await Venta.find({
      fecha: { $gte: inicioMes, $lte: finMes },
      estado: { $in: ['entregado', 'listo_entrega', 'garantia', 'cortesia', 'reproceso'] }
    });
    
    let totalMes = 0;
    ventasMes.forEach(v => { totalMes += parseFloat(v.total.toString()); });
    
    const productosBajoStock = await Producto.countDocuments({
      $expr: { $lte: ['$stock', '$stock_minimo'] },
      activo: true
    });
    
    const Paciente = require('../models/Paciente');
    const totalClientes = await Paciente.countDocuments({ activo: true });
    
    const ventasPendientes = await Venta.countDocuments({
      estado: { $in: ['por_enviar', 'laboratorio', 'garantia', 'cortesia', 'reproceso'] },
      activo: true
    });
    
    res.json({
      ventasHoy: ventasHoy.length,
      totalHoy,
      ventasMes: ventasMes.length,
      totalMes,
      productosBajoStock,
      totalClientes,
      ventasPendientes
    });
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener estadísticas del dashboard');
  }
};

/**
 * Devuelve el conteo de ventas activas distribuidas por cada uno de los estados
 * del flujo de trabajo de la óptica.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res - Mapa `{ [estado]: cantidad }`.
 */
exports.getVentasPorEstado = async (req, res) => {
  try {
    const estados = ['por_enviar', 'laboratorio', 'garantia', 'cortesia', 'reproceso', 'listo_entrega', 'entregado', 'cancelado'];
    const resultado = {};
    
    for (const estado of estados) {
      const count = await Venta.countDocuments({ estado, activo: true });
      resultado[estado] = count;
    }
    
    res.json(resultado);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener ventas por estado');
  }
};

/**
 * Obtiene el listado detallado de productos con bajo stock incluyendo tipo y marca
 * para las vistas de reposición de inventario y alertas del dashboard.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
exports.getProductosBajoStockDetallado = async (req, res) => {
  try {
    const productos = await Producto.find({
      $expr: { $lte: ['$stock', '$stock_minimo'] },
      activo: true
    }).select('nombre codigo stock stock_minimo tipo marca');
    
    const resultado = productos.map(p => ({
      id: p._id,
      nombre: p.nombre,
      codigo: p.codigo,
      stock: p.stock,
      stock_minimo: p.stock_minimo,
      tipo: p.tipo,
      marca: p.marca
    }));
    
    res.json(resultado);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener detalle de stock bajo');
  }
};