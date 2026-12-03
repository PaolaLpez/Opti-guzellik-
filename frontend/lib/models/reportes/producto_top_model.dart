/**
 * @fileoverview Modelo de reporte para el ranking de productos más vendidos en Óptica Güzellik.
 */

/**
 * Representa un producto agregado en el reporte de ventas top, incluyendo
 * unidades desplazadas e importe total generado en el periodo consultado.
 */
class ProductoTop {
  final String id;
  final String nombre;
  final int cantidadVendida;
  final double totalVendido;
  final String tipo;

  ProductoTop({
    required this.id,
    required this.nombre,
    required this.cantidadVendida,
    required this.totalVendido,
    required this.tipo,
  });

  /**
   * Deserializa un elemento de agregación del endpoint de productos más vendidos.
   */
  factory ProductoTop.fromJson(Map<String, dynamic> json) {
    return ProductoTop(
      id: json['_id'] ?? '',
      nombre: json['nombre'] ?? '',
      cantidadVendida: json['cantidad'] ?? 0,
      totalVendido: (json['total'] ?? 0).toDouble(),
      tipo: json['tipo'] ?? 'producto',
    );
  }
}