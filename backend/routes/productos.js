/**
 * @fileoverview Enrutador de catálogo e inventario (`/api/productos`) para Óptica Güzellik.
 * Aplica autenticación JWT en todas las rutas, autorización diferenciada por rol
 * (`esAdminOEmpleado` para alta/edición/stock y `esAdmin` para desactivación) y validación
 * de ObjectId y esquemas de entrada.
 */

const express = require('express');
const router = express.Router();
const productoController = require('../controllers/productoController');
const { verificarToken, esAdmin, esAdminOEmpleado } = require('../middleware/authMiddleware');
const { mongoIdParam } = require('../middleware/mongoId');
const { handleValidationErrors } = require('../middleware/handleValidation');
const {
  createProductoValidators,
  updateProductoValidators,
} = require('../validators/productoValidators');

router.get('/', verificarToken, productoController.getProductos);
router.get('/bajo-stock', verificarToken, productoController.getProductosBajoStock);

router.get('/:id', verificarToken, mongoIdParam(), productoController.getProductoById);

router.post(
  '/',
  verificarToken,
  esAdminOEmpleado,
  createProductoValidators,
  handleValidationErrors,
  productoController.createProducto
);
router.put(
  '/:id',
  verificarToken,
  esAdminOEmpleado,
  mongoIdParam(),
  updateProductoValidators,
  handleValidationErrors,
  productoController.updateProducto
);
/** DELETE /api/productos/:id — Desactivación lógica reservada exclusivamente a administradores. */
router.delete('/:id', verificarToken, esAdmin, mongoIdParam(), productoController.deleteProducto);
router.patch('/:id/stock', verificarToken, esAdminOEmpleado, mongoIdParam(), productoController.updateStock);
router.patch('/:id/toggle', verificarToken, esAdminOEmpleado, mongoIdParam(), productoController.toggleActivo);

module.exports = router;
