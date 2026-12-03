/**
 * @fileoverview Contenedor tipo tarjeta para agrupar secciones de formularios en Óptica Güzellik.
 * Provee fondo blanco, bordes redondeados, recorte anti-aliasing y sombra institucional suave.
 */
import 'package:flutter/material.dart';
import '../../utils/colors.dart';

/**
 * Tarjeta contenedora reutilizable que estandariza la presentación visual de bloques
 * de formulario y listados. Permite sobreescribir el relleno interno mediante [padding].
 */
class FormCard extends StatelessWidget {
  final Widget child;
  final EdgeInsets? padding;

  const FormCard({
    Key? key,
    required this.child,
    this.padding,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: AppColors.azulMarino.withOpacity(0.08),
            blurRadius: 20,
            offset: Offset(0, 5),
            spreadRadius: 0,
          ),
        ],
      ),
      child: Padding(
        padding: padding ?? EdgeInsets.all(28),
        child: child,
      ),
    );
  }
}