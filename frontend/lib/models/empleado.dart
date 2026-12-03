/**
 * @fileoverview Modelo de dominio para empleados y usuarios del sistema de Óptica Güzellik.
 * Mapea los documentos de usuarios retornados por la API REST a objetos tipados en Dart.
 */

/**
 * Representa un usuario interno de la óptica con su rol de acceso (`admin` o `empleado`),
 * datos de contacto, estado de activación y fecha de alta.
 */
class Empleado {
  final String id;
  final String nombre;
  final String email;
  final String rol;
  final String telefono;
  final bool activo;
  final DateTime fechaRegistro;

  Empleado({
    required this.id,
    required this.nombre,
    required this.email,
    required this.rol,
    required this.telefono,
    required this.activo,
    required this.fechaRegistro,
  });

  /**
   * Construye una instancia de [Empleado] desde el mapa JSON del backend,
   * tolerando identificadores bajo `_id` o `id` y valores por defecto seguros.
   */
  factory Empleado.fromJson(Map<String, dynamic> json) {
    return Empleado(
      id: json['_id'] ?? json['id'] ?? '',
      nombre: json['nombre'] ?? '',
      email: json['email'] ?? '',
      rol: json['rol'] ?? 'empleado',
      telefono: json['telefono'] ?? '',
      activo: json['activo'] ?? true,
      fechaRegistro: json['fecha_registro'] != null 
          ? DateTime.parse(json['fecha_registro']) 
          : DateTime.now(),
    );
  }

  /**
   * Serializa los campos editables del empleado para solicitudes de creación o actualización.
   */
  Map<String, dynamic> toJson() {
    return {
      'nombre': nombre,
      'email': email,
      'rol': rol,
      'telefono': telefono,
      'activo': activo,
    };
  }
}