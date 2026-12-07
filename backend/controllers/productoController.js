/**
 * @fileoverview Controlador de catálogo e inventario de productos para Óptica Güzellik.
 * Gestiona la consulta filtrada de productos, alertas de bajo stock, alta y edición con
 * unicidad de código, ajustes directos de stock y activación/desactivación lógica.
 */

const Producto = require('../models/Producto');
const { handleServerError } = require('../middleware/errorHandler');

/**
 * Escapa caracteres especiales de regex para búsquedas seguras desde query strings.
 *
 * @param {string} s - Término de búsqueda original.
 * @returns {string} Término escapado para `$regex`.
 */
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Lista blanca de campos permitidos desde req.body para prevenir inyección de operadores
// de MongoDB ($set, $unset, $rename, etc.) y asignación masiva no controlada.
const CAMPOS_PRODUCTO = [
  'tipo', 'codigo', 'nombre', 'descripcion', 'marca', 'modelo', 'imagenes',
  'precios', 'stock', 'stock_minimo', 'armazon', 'mica', 'lente_contacto',
];

/**
 * Extrae únicamente los campos autorizados en `CAMPOS_PRODUCTO` del cuerpo de la solicitud.
 *
 * @param {Record<string, any>} body - Payload entrante.
 * @returns {Record<string, any>} Objeto sanitizado para crear o actualizar productos.
 */
function pickProductoData(body) {
  const data = {};
  for (const campo of CAMPOS_PRODUCTO) {
    if (body[campo] !== undefined) data[campo] = body[campo];
  }
  return data;
}

/**
 * Obtiene el listado de productos ordenado por fecha de alta descendente,
 * admitiendo filtros opcionales por `tipo`, `activo` y búsqueda libre (`search`)
 * en nombre, código o marca.
 *
 * @param {import('express').Request} req - Query params opcionales: `tipo`, `activo`, `search`.
 * @param {import('express').Response} res
 */
exports.getProductos = async (req, res) => {
  try {
    const { tipo, activo, search } = req.query;
    let filtro = {};

    if (tipo) filtro.tipo = tipo;
    if (activo !== undefined) filtro.activo = activo === 'true';

    if (search && typeof search === 'string') {
      const term = escapeRegex(search);
      filtro.$or = [
        { nombre: { $regex: term, $options: 'i' } },
        { codigo: { $regex: term, $options: 'i' } },
        { marca: { $regex: term, $options: 'i' } }
      ];
    }

    const productos = await Producto.find(filtro).sort({ fecha_alta: -1 });

    
    res.json(productos);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener productos');
  }
};

/**
 * Obtiene los productos activos cuyo inventario actual es menor o igual a su `stock_minimo`
 * mediante comparación de campos a nivel de documento (`$expr`).
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
exports.getProductosBajoStock = async (req, res) => {
  try {
    const productos = await Producto.find({
      $expr: { $lte: ['$stock', '$stock_minimo'] },
      activo: true
    });
    res.json(productos);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener productos con bajo stock');
  }
};

/**
 * Obtiene el detalle de un producto específico por su ObjectId.
 *
 * @param {import('express').Request} req - Parámetro de ruta `id`.
 * @param {import('express').Response} res
 */
exports.getProductoById = async (req, res) => {
  try {
    const producto = await Producto.findById(req.params.id);
    if (!producto) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }
    res.json(producto);
  } catch (error) {
    return handleServerError(res, error, 'Error al obtener el producto');
  }
};

/**
 * Registra un nuevo producto verificando previamente la unicidad de su `codigo`
 * y filtrando los campos aceptados por lista blanca.
 *
 * @param {import('express').Request} req - Datos del producto en `req.body`.
 * @param {import('express').Response} res - Retorna 201 con el producto creado o 400 si el código ya existe.
 */
exports.createProducto = async (req, res) => {
  try {

    const existingProduct = await Producto.findOne({ codigo: req.body.codigo });
    if (existingProduct) {
      return res.status(400).json({ message: 'Ya existe un producto con este código' });
    }
    
    const producto = new Producto({
      ...pickProductoData(req.body),
      fecha_modificacion: new Date()
    });
    
    const nuevoProducto = await producto.save();
    res.status(201).json(nuevoProducto);
  } catch (error) {
    console.error('Error en createProducto:', error);
    return res.status(400).json({ message: 'Datos de producto no válidos' });
  }
};

/**
 * Actualiza un producto existente verificando que el nuevo `codigo` (si se envía)
 * no colisione con otro documento y ejecutando validadores de Mongoose.
 *
 * @param {import('express').Request} req - Parámetro `id` y campos actualizables en `req.body`.
 * @param {import('express').Response} res
 */
exports.updateProducto = async (req, res) => {
  try {
    
    if (req.body.codigo) {
      const existingProduct = await Producto.findOne({
        codigo: req.body.codigo,
        _id: { $ne: req.params.id }
      });
      if (existingProduct) {
        return res.status(400).json({ message: 'Ya existe otro producto con este código' });
      }
    }
    
    const producto = await Producto.findByIdAndUpdate(
      req.params.id,
      { ...pickProductoData(req.body), fecha_modificacion: new Date() },
      { new: true, runValidators: true }
    );
    
    if (!producto) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }

    res.json(producto);
  } catch (error) {
    console.error('Error en updateProducto:', error);
    return res.status(400).json({ message: 'Datos de actualización no válidos' });
  }
};

/**
 * Desactiva lógicamente un producto (`activo: false`) para mantener consistencia
 * en el historial de ventas sin eliminarlo físicamente de la colección.
 *
 * @param {import('express').Request} req - Parámetro `id`.
 * @param {import('express').Response} res
 */
exports.deleteProducto = async (req, res) => {
  try {
    
    const producto = await Producto.findByIdAndUpdate(
      req.params.id,
      { activo: false, fecha_modificacion: new Date() },
      { new: true }
    );
    
    if (!producto) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }
    
    res.json({ message: 'Producto desactivado correctamente', producto });
  } catch (error) {
    return handleServerError(res, error, 'Error al desactivar el producto');
  }
};

/**
 * Actualiza directamente el stock disponible de un producto validando que no sea negativo.
 *
 * @param {import('express').Request} req - Parámetro `id` y cuerpo `{ stock }`.
 * @param {import('express').Response} res
 */
exports.updateStock = async (req, res) => {
  try {
    
    const { stock } = req.body;
    
    if (stock === undefined || stock < 0) {
      return res.status(400).json({ message: 'Stock inválido' });
    }
    
    const producto = await Producto.findByIdAndUpdate(
      req.params.id,
      { stock, fecha_modificacion: new Date() },
      { new: true }
    );
    
    if (!producto) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }

    res.json(producto);
  } catch (error) {
    return handleServerError(res, error, 'Error al actualizar el stock');
  }
};

/**
 * Alterna el estado de disponibilidad (`activo`) de un producto en el catálogo.
 *
 * @param {import('express').Request} req - Parámetro `id` y cuerpo `{ activo }`.
 * @param {import('express').Response} res
 */
exports.toggleActivo = async (req, res) => {
  try {

    
    const { activo } = req.body;
    
    const producto = await Producto.findByIdAndUpdate(
      req.params.id,
      { activo, fecha_modificacion: new Date() },
      { new: true }
    );
    
    if (!producto) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }
    
    res.json(producto);
  } catch (error) {
    return handleServerError(res, error, 'Error al cambiar estado del producto');
  }
};