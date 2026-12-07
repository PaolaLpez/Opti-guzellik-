/**
 * @fileoverview Implementación de descarga de archivos Excel para Flutter Web (`dart:html`).
 * Cargada mediante importación condicional desde [ExportService].
 */

import 'dart:html' as html;

/**
 * Crea un `Blob` XLSX en memoria a partir de [bytes], dispara su descarga directa
 * en el navegador con el nombre [filename] y revoca la URL temporal generada.
 */
Future<void> guardarYCompartirExcel(
  List<int> bytes,
  String filename,
  String shareText,
) async {
  final blob = html.Blob(
    [bytes],
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  final url = html.Url.createObjectUrlFromBlob(blob);
  html.AnchorElement(href: url)
    ..setAttribute('download', filename)
    ..click();
  html.Url.revokeObjectUrl(url);
}
