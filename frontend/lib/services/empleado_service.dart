/**
 * @fileoverview Servicio CRUD para la administración de empleados y usuarios
 * de Óptica Güzellik contra el recurso `/api/usuarios`.
 */

import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../models/empleado.dart';
import '../utils/app_config.dart';

/**
 * Gestiona la consulta, alta, edición, baja lógica y activación de cuentas de [Empleado].
 */
class EmpleadoService {
  static String get baseUrl => '${AppConfig.apiBaseUrl}/usuarios';

  /**
   * Recupera el token JWT persistido en [SharedPreferences].
   */
  static Future<String?> _getToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString('token');
  }

  /**
   * Extrae el campo `message` del cuerpo JSON de error del backend, o retorna
   * un texto genérico con el código HTTP si no es parseable.
   */
  static String _mensajeError(http.Response response) {
    try {
      final data = json.decode(response.body);
      if (data is Map && data['message'] is String) {
        return data['message'];
      }
    } catch (_) {}
    return 'Error ${response.statusCode}';
  }

  /**
   * Obtiene el listado completo de empleados registrados (`GET /usuarios`).
   */
  static Future<List<Empleado>> getEmpleados() async {
    try {
      final token = await _getToken();
      final response = await http.get(
        Uri.parse(baseUrl),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );

      if (response.statusCode == 200) {
        final List<dynamic> data = json.decode(response.body);
        return data.map((json) => Empleado.fromJson(json)).toList();
      } else {
        throw Exception('Error al cargar empleados: ${response.statusCode}');
      }
    } catch (e) {
      throw Exception('Error de conexión: $e');
    }
  }

  /**
   * Registra un nuevo empleado en el sistema (`POST /usuarios`) y retorna
   * la instancia [Empleado] creada.
   */
  static Future<Empleado> createEmpleado(Map<String, dynamic> empleadoData) async {
    try {
      final token = await _getToken();
      final response = await http.post(
        Uri.parse(baseUrl),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: json.encode(empleadoData),
      );

      if (response.statusCode == 201) {
        final data = json.decode(response.body);
        return Empleado.fromJson(data);
      } else {
        throw Exception(_mensajeError(response));
      }
    } catch (e) {
      throw Exception('Error de conexión: $e');
    }
  }

  /**
   * Actualiza los datos del empleado identificado por [id] (`PUT /usuarios/:id`).
   */
  static Future<Empleado> updateEmpleado(String id, Map<String, dynamic> empleadoData) async {
    try {
      final token = await _getToken();
      final response = await http.put(
        Uri.parse('$baseUrl/$id'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: json.encode(empleadoData),
      );

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return Empleado.fromJson(data);
      } else {
        throw Exception(_mensajeError(response));
      }
    } catch (e) {
      throw Exception('Error de conexión: $e');
    }
  }

  /**
   * Elimina o desactiva un empleado existente mediante `DELETE /usuarios/:id`.
   */
  static Future<void> deleteEmpleado(String id) async {
    final token = await _getToken();
    http.Response response;
    try {
      response = await http.delete(
        Uri.parse('$baseUrl/$id'),
        headers: {
          'Authorization': 'Bearer $token',
        },
      );
    } catch (e) {
      throw Exception('Error de conexión: $e');
    }

    if (response.statusCode != 200) {
      throw Exception(_mensajeError(response));
    }
  }

  /**
   * Alterna el estado de activación (`activo`) del empleado [id] mediante `PATCH /usuarios/:id`.
   */
  static Future<Empleado> toggleActivo(String id, bool activo) async {
    final token = await _getToken();
    http.Response response;
    try {
      response = await http.patch(
        Uri.parse('$baseUrl/$id'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: json.encode({'activo': activo}),
      );
    } catch (e) {
      throw Exception('Error de conexión: $e');
    }

    if (response.statusCode == 200) {
      final data = json.decode(response.body);
      return Empleado.fromJson(data);
    } else {
      throw Exception(_mensajeError(response));
    }
  }
}