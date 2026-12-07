/**
 * @fileoverview Utilidades de presentación y transición para los estados de una venta
 * en Óptica Güzellik, alineadas con el esquema `Venta.js` del backend.
 */

import 'package:flutter/material.dart';

/**
 * Mapea los códigos internos de `Venta.estado` a etiquetas legibles en español,
 * colores de distintivo y la regla de transición automática al liquidar saldo.
 */
class VentaEstados {
  VentaEstados._();

  /**
   * Traduce el código interno [estado] a su etiqueta en español para la interfaz,
   * retornando `'—'` cuando es nulo.
   */
  static String etiqueta(String? estado) {
    switch (estado) {
      case 'por_enviar':
        return 'Por enviar';
      case 'laboratorio':
        return 'En laboratorio';
      case 'garantia':
        return 'Garantía';
      case 'cortesia':
        return 'Cortesía';
      case 'reproceso':
        return 'Reproceso';
      case 'listo_entrega':
        return 'Listo para entrega';
      case 'entregado':
        return 'Entregado';
      case 'cancelado':
        return 'Cancelado';
      default:
        return estado ?? '—';
    }
  }

  /**
   * Retorna el [Color] semántico asignado a [estado] para badges, chips e indicadores.
   */
  static Color color(String? estado) {
    switch (estado) {
      case 'por_enviar':
        return Colors.orange;
      case 'laboratorio':
        return Colors.blue;
      case 'garantia':
        return Colors.teal;
      case 'cortesia':
        return Colors.pink;
      case 'reproceso':
        return Colors.deepOrange;
      case 'listo_entrega':
        return Colors.green;
      case 'entregado':
        return Colors.purple;
      case 'cancelado':
        return Colors.red;
      default:
        return Colors.grey;
    }
  }

  /**
   * Determina el estado resultante al liquidar una venta: el flujo normal
   * (`por_enviar` o `laboratorio`) avanza a `listo_entrega`, respetando estados
   * explícitos como `garantia`, `cortesia`, `reproceso` o `listo_entrega`.
   */
  static String alLiquidar(String seleccionado) {
    if (seleccionado == 'por_enviar' || seleccionado == 'laboratorio') {
      return 'listo_entrega';
    }
    return seleccionado;
  }
}
