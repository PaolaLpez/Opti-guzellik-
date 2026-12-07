/**
 * @fileoverview Validadores y sanitizadores de entrada reutilizables para formularios
 * de Óptica Güzellik (validación de correo, límites de contraseña y texto en una línea).
 */

/**
 * Conjunto estático de validadores de entrada del lado cliente (formato y longitud).
 * Actúa como primera línea de retroalimentación UX sin sustituir la validación del backend.
 */
class InputValidators {
  InputValidators._();

  static final RegExp _email = RegExp(
    r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$',
  );

  /**
   * Valida que [value] no esté vacío, no supere los 254 caracteres (límite RFC)
   * y cumpla con un formato básico de correo electrónico.
   */
  static String? email(String? value) {
    if (value == null || value.trim().isEmpty) {
      return 'Ingresa tu correo';
    }
    final t = value.trim();
    if (t.length > 254) {
      return 'Correo demasiado largo';
    }
    if (!_email.hasMatch(t)) {
      return 'Formato de correo no válido';
    }
    return null;
  }

  /**
   * Valida la contraseña en el formulario de inicio de sesión aplicando límites
   * razonables (`8` a `128` caracteres); la política de complejidad aplica en el backend.
   */
  static String? passwordLogin(String? value) {
    if (value == null || value.isEmpty) {
      return 'Ingresa tu contraseña';
    }
    if (value.length < 8) {
      return 'La contraseña debe tener al menos 8 caracteres';
    }
    if (value.length > 128) {
      return 'Contraseña demasiado larga';
    }
    return null;
  }

  /**
   * Reemplaza saltos de línea por espacios, recorta extremos y trunca [input]
   * a un máximo de [maxLength] caracteres.
   */
  static String trimSingleLine(String input, int maxLength) {
    var s = input.replaceAll(RegExp(r'[\r\n]'), ' ').trim();
    if (s.length > maxLength) {
      s = s.substring(0, maxLength);
    }
    return s;
  }
}
