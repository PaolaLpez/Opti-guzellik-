/**
 * @fileoverview Implementación de guardado y compartido de archivos Excel para
 * plataformas nativas (`dart:io`: Android, iOS, Windows, macOS y Linux).
 * Cargada mediante importación condicional desde [ExportService].
 */

import 'dart:io';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

/**
 * Escribe los [bytes] del archivo Excel [filename] en el directorio temporal
 * del sistema y abre la hoja nativa para compartir con el texto [shareText].
 */
Future<void> guardarYCompartirExcel(
  List<int> bytes,
  String filename,
  String shareText,
) async {
  final directory = await getTemporaryDirectory();
  final path = '${directory.path}/$filename';
  final file = File(path);
  await file.writeAsBytes(bytes);
  await Share.shareXFiles([XFile(path)], text: shareText);
}
