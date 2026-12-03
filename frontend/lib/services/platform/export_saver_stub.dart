/**
 * @fileoverview Stub de respaldo para la exportación de archivos Excel en plataformas
 * que no soportan `dart:io` ni `dart:html`. Permite compilar las importaciones
 * condicionales de [ExportService] sin errores de resolución.
 */

/**
 * Implementación por defecto que lanza [UnsupportedError] cuando el entorno
 * de ejecución no corresponde a plataformas nativas IO ni Flutter Web.
 */
Future<void> guardarYCompartirExcel(
  List<int> bytes,
  String filename,
  String shareText,
) async {
  throw UnsupportedError('Exportación a Excel no soportada en esta plataforma.');
}
