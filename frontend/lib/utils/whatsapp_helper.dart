/**
 * @fileoverview Helper para iniciar conversaciones de WhatsApp con pacientes y
 * clientes de Óptica Güzellik mediante enlaces profundos `wa.me`.
 */

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

/**
 * Normaliza números telefónicos mexicanos y abre la aplicación externa de WhatsApp
 * con un mensaje de saludo prellenado.
 */
class WhatsAppHelper {
  /**
   * Elimina caracteres no numéricos de [telefono] y antepone el código de país de
   * México (`52`) cuando tiene 10 dígitos; retorna `null` si no contiene dígitos.
   */
  static String? _formatearTelefono(String telefono) {
    final digitos = telefono.replaceAll(RegExp(r'[^0-9]'), '');
    if (digitos.isEmpty) return null;
    if (digitos.startsWith('52')) return digitos;
    if (digitos.length == 10) return '52$digitos';
    return digitos;
  }

  /**
   * Abre WhatsApp con el [telefono] del paciente/cliente [nombre] y un saludo
   * prellenado listo para enviar. Muestra un [SnackBar] si el número es inválido
   * o si el sistema no puede abrir la aplicación externa.
   */
  static Future<void> contactar(
    BuildContext context, {
    required String telefono,
    required String nombre,
  }) async {
    final numero = _formatearTelefono(telefono);
    if (numero == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Este paciente no tiene un teléfono válido registrado'),
          backgroundColor: Colors.orange,
        ),
      );
      return;
    }

    final primerNombre = nombre.trim().split(' ').first;
    final mensaje = 'Hola $primerNombre, te saluda Óptica Güzellik. '
        '¿En qué podemos ayudarte?';

    final uri = Uri.parse(
      'https://wa.me/$numero?text=${Uri.encodeComponent(mensaje)}',
    );

    final abierto = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!abierto && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('No se pudo abrir WhatsApp'),
          backgroundColor: Colors.red,
        ),
      );
    }
  }
}
