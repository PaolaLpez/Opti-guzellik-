/**
 * @fileoverview Modelo de resumen financiero de ventas para el módulo de reportes de Óptica Güzellik.
 */

/**
 * Agrupa las métricas consolidadas de ventas en un rango de fechas:
 * monto total, número de transacciones, ticket promedio y desglose por método de pago.
 */
class ResumenVentas {
  final double totalVentas;
  final int cantidadVentas;
  final double efectivo;
  final double tarjeta;
  final double transferencia;
  final double promedioVenta;

  ResumenVentas({
    required this.totalVentas,
    required this.cantidadVentas,
    required this.efectivo,
    required this.tarjeta,
    required this.transferencia,
    required this.promedioVenta,
  });

  /**
   * Construye un [ResumenVentas] desde el objeto de resumen devuelto por la API de reportes.
   */
  factory ResumenVentas.fromJson(Map<String, dynamic> json) {
    return ResumenVentas(
      totalVentas: (json['totalVentas'] ?? 0).toDouble(),
      cantidadVentas: json['cantidadVentas'] ?? 0,
      efectivo: (json['efectivo'] ?? 0).toDouble(),
      tarjeta: (json['tarjeta'] ?? 0).toDouble(),
      transferencia: (json['transferencia'] ?? 0).toDouble(),
      promedioVenta: (json['promedioVenta'] ?? 0).toDouble(),
    );
  }
}