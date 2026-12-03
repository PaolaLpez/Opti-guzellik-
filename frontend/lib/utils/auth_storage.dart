/**
 * @fileoverview Utilidad de persistencia local de sesión y preferencias de acceso
 * para Óptica Güzellik, respaldada por [SharedPreferences].
 */

import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

/**
 * Administra el almacenamiento local del token JWT, el perfil del usuario autenticado
 * y el historial de correos electrónicos recientes para autocompletado en el login.
 */
class AuthStorage {
  static const String _tokenKey = 'token';
  static const String _userDataKey = 'user_data';
  static const String _recentEmailsKey = 'recent_emails';
  static const int _maxRecentEmails = 5;

  /**
   * Persiste el token JWT de la sesión activa bajo la clave `token`.
   */
  static Future<void> saveToken(String token) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokenKey, token);
  }

  /**
   * Recupera el token JWT almacenado localmente, o `null` si no existe.
   */
  static Future<String?> getToken() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString(_tokenKey);
    return token;
  }

  /**
   * Serializa y guarda el mapa de datos del usuario autenticado bajo `user_data`.
   */
  static Future<void> saveUserData(Map<String, dynamic> userData) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_userDataKey, jsonEncode(userData));
  }

  /**
   * Decodifica y retorna el mapa de datos del usuario guardado localmente, o `null`.
   */
  static Future<Map<String, dynamic>?> getUserData() async {
    final prefs = await SharedPreferences.getInstance();
    final userStr = prefs.getString(_userDataKey);
    if (userStr != null) {
      return jsonDecode(userStr);
    }
    return null;
  }

  /**
   * Elimina el token JWT y los datos del usuario para cerrar la sesión local,
   * conservando el historial de correos recientes.
   */
  static Future<void> clearSession() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
    await prefs.remove(_userDataKey);
  }

  /**
   * Indica si existe un token JWT no vacío almacenado localmente.
   */
  static Future<bool> isLoggedIn() async {
    final token = await getToken();
    return token != null && token.isNotEmpty;
  }

  /**
   * Retorna hasta [_maxRecentEmails] correos utilizados recientemente en el login.
   */
  static Future<List<String>> getRecentEmails() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getStringList(_recentEmailsKey) ?? [];
  }

  /**
   * Registra [email] normalizado al inicio del historial de correos recientes,
   * eliminando duplicados y acotando la lista a [_maxRecentEmails] elementos.
   */
  static Future<void> addRecentEmail(String email) async {
    final correo = email.trim().toLowerCase();
    if (correo.isEmpty) return;

    final prefs = await SharedPreferences.getInstance();
    final actuales = prefs.getStringList(_recentEmailsKey) ?? [];

    actuales.removeWhere((e) => e.toLowerCase() == correo);
    actuales.insert(0, correo);

    await prefs.setStringList(
      _recentEmailsKey,
      actuales.take(_maxRecentEmails).toList(),
    );
  }
}
