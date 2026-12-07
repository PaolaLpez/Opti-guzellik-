/**
 * @fileoverview Paleta cromática corporativa y gradientes reutilizables de Óptica Güzellik.
 * Centraliza los tokens de color de marca para mantener consistencia visual en toda la app.
 */

import 'package:flutter/material.dart';

/**
 * Define los colores institucionales y gradientes lineales aplicados en fondos,
 * botones, tarjetas y barras de navegación de la interfaz Flutter.
 */
class AppColors {
  // Azul Real / Azul Profundo (predominante)
  static const Color azulReal = Color(0xFF1A2B4C); // #1A2B4C
  
  // Azul Marino (sombras, profundidad)
  static const Color azulMarino = Color(0xFF0F1A30); // #0F1A30
  
  // Azul Cobalto (transición)
  static const Color azulCobalto = Color(0xFF2A4F6E); // #2A4F6E
  
  // Turquesa / Aqua (toque brillante)
  static const Color turquesa = Color(0xFF40B7B7); // #40B7B7
  
  /**
   * Gradiente vertical principal usado en pantallas de bienvenida y autenticación.
   */
  static LinearGradient get backgroundGradient => LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [
      azulReal,
      azulCobalto,
      turquesa.withOpacity(0.8),
    ],
    stops: [0.0, 0.6, 1.0],
  );
  
  /**
   * Gradiente horizontal de énfasis para botones de acción primaria.
   */
  static LinearGradient get buttonGradient => LinearGradient(
    begin: Alignment.centerLeft,
    end: Alignment.centerRight,
    colors: [
      azulCobalto,
      turquesa,
    ],
  );
  
  /**
   * Gradiente claro sutil utilizado en contenedores y tarjetas elevadas.
   */
  static LinearGradient get cardGradient => LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [
      Colors.white,
      Colors.white.withOpacity(0.95),
    ],
  );

  /**
   * Gradiente sutil para AppBars que alinea las pantallas internas con la identidad
   * del login sin sacrificar legibilidad en vistas operativas.
   */
  static LinearGradient get appBarGradient => LinearGradient(
    begin: Alignment.centerLeft,
    end: Alignment.centerRight,
    colors: [
      azulReal,
      azulCobalto,
    ],
  );
}
