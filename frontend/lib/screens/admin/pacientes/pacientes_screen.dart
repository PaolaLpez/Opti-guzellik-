/**
 * @fileoverview Directorio y gestión de pacientes (OP-08) para Óptica Güzellik.
 * Muestra el listado de pacientes registrados con búsqueda en tiempo real por
 * nombre o teléfono, filtro de pacientes inactivos, contacto directo vía WhatsApp
 * y navegación al registro integral, expediente clínico y eliminación.
 */

import 'package:flutter/material.dart';
import '../../../utils/colors.dart';
import '../../../services/paciente_service.dart';
import '../../../models/pacientes/paciente_model.dart';
import '../../../utils/whatsapp_helper.dart';
import '../../../widgets/forms/form_card.dart';
import 'registro_paciente_consulta.dart';
import 'paciente_detalle_screen.dart'; // â†� Este SÃ� lo necesitas para ver detalle

/**
 * Pantalla principal del directorio de pacientes en el módulo administrativo.
 */
class PacientesScreen extends StatefulWidget {
  @override
  _PacientesScreenState createState() => _PacientesScreenState();
}

/** Estado de [PacientesScreen] que administra la carga, filtrado y acciones sobre pacientes. */
class _PacientesScreenState extends State<PacientesScreen> {
  List<Paciente> _pacientes = [];
  bool _isLoading = true;
  String? _errorMessage;
  String _searchQuery = '';
  bool _mostrarInactivos = false;

  @override
  void initState() {
    super.initState();
    _cargarPacientes();
  }

  /** Consulta todos los pacientes registrados mediante [PacienteService.getPacientes]. */
  Future<void> _cargarPacientes() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final pacientes = await PacienteService.getPacientes();
      setState(() {
        _pacientes = pacientes;
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _errorMessage = e.toString();
        _isLoading = false;
      });
    }
  }

  /**
   * Filtra [_pacientes] según el estado activo/inactivo y el término de búsqueda
   * ingresado (coincidencia por nombre o número telefónico).
   */
  List<Paciente> get _pacientesFiltrados {
    var resultados = _pacientes;

    if (!_mostrarInactivos) {
      resultados = resultados.where((p) => p.activo).toList();
    }

    if (_searchQuery.isNotEmpty) {
      final query = _searchQuery.toLowerCase().trim();
      resultados = resultados.where((p) {
        return p.nombre.toLowerCase().contains(query) ||
            p.telefono.contains(query);
      }).toList();
    }

    return resultados;
  }

  /** Navega al flujo de registro de paciente con consulta inicial ([RegistroPacienteConsulta]). */
  void _nuevoPaciente() async {
    final result = await Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => RegistroPacienteConsulta()),
    );
    if (result == true) {
      _cargarPacientes();
    }
  }

  /** Abre el expediente clínico y de compras en [PacienteDetalleScreen] y recarga si hubo cambios. */
  void _verDetalle(Paciente paciente) async {
    final result = await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => PacienteDetalleScreen(paciente: paciente),
      ),
    );
    if (result == true) {
      _cargarPacientes();
    }
  }

  /** Solicita confirmación y elimina el registro del [paciente] mediante [PacienteService.deletePaciente]. */
  Future<void> _eliminarPaciente(Paciente paciente) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('Eliminar Paciente'),
        content: Text('Â¿EstÃ¡s seguro de eliminar a ${paciente.nombre}?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text('Cancelar'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(context, true),
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            child: Text('Eliminar'),
          ),
        ],
      ),
    );

    if (confirm == true) {
      try {
        await PacienteService.deletePaciente(paciente.id);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Paciente eliminado correctamente'),
            backgroundColor: Colors.green,
          ),
        );
        _cargarPacientes();
      } catch (e) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Error al eliminar: $e'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.grey[100],
      body: Column(
        children: [
          // Cabecera
          Container(
            padding: EdgeInsets.all(24),
            color: Colors.white,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Pacientes',
                      style: TextStyle(
                        fontSize: 28,
                        fontWeight: FontWeight.bold,
                        color: AppColors.azulReal,
                      ),
                    ),
                    ElevatedButton.icon(
                      onPressed: _nuevoPaciente,
                      icon: Icon(Icons.person_add),
                      label: Text('Nuevo Paciente'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.turquesa,
                        foregroundColor: Colors.white,
                        padding: EdgeInsets.symmetric(
                          horizontal: 20,
                          vertical: 12,
                        ),
                      ),
                    ),
                  ],
                ),
                SizedBox(height: 16),
                Row(
                  children: [
                    // Barra de bÃºsqueda
                    Container(
                      width: 400,
                      child: TextField(
                        decoration: InputDecoration(
                          hintText: 'Buscar por nombre, telÃ©fono',
                          prefixIcon: Icon(
                            Icons.search,
                            color: AppColors.azulCobalto,
                          ),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide.none,
                          ),
                          filled: true,
                          fillColor: Colors.grey[200],
                          contentPadding: EdgeInsets.symmetric(horizontal: 16),
                        ),
                        onChanged: (value) {
                          setState(() {
                            _searchQuery = value;
                          });
                        },
                      ),
                    ),
                    SizedBox(width: 16),
                    Switch(
                      value: _mostrarInactivos,
                      activeColor: AppColors.azulCobalto,
                      onChanged: (value) {
                        setState(() {
                          _mostrarInactivos = value;
                        });
                      },
                    ),
                    Text(
                      'Mostrar inactivos',
                      style: TextStyle(color: Colors.grey[700]),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // Lista de pacientes
          Expanded(
            child: _isLoading
                ? Center(child: CircularProgressIndicator())
                : _errorMessage != null
                ? Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.error_outline, size: 64, color: Colors.red),
                        SizedBox(height: 16),
                        Text(
                          'Error al cargar pacientes',
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        Text(_errorMessage!),
                        SizedBox(height: 16),
                        ElevatedButton(
                          onPressed: _cargarPacientes,
                          child: Text('Reintentar'),
                        ),
                      ],
                    ),
                  )
                : _pacientesFiltrados.isEmpty
                ? Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(
                          Icons.people_outline,
                          size: 64,
                          color: Colors.grey,
                        ),
                        SizedBox(height: 16),
                        Text(
                          'No hay pacientes',
                          style: TextStyle(fontSize: 18, color: Colors.grey),
                        ),
                        SizedBox(height: 8),
                        Text(
                          'Agrega un nuevo paciente para comenzar',
                          style: TextStyle(color: Colors.grey),
                        ),
                      ],
                    ),
                  )
                : ListView.builder(
                    padding: EdgeInsets.all(16),
                    itemCount: _pacientesFiltrados.length,
                    itemBuilder: (context, index) {
                      final paciente = _pacientesFiltrados[index];
                      return _buildPacienteCard(paciente);
                    },
                  ),
          ),
        ],
      ),
    );
  }

  Widget _buildPacienteCard(Paciente paciente) {
    return Padding(
      padding: EdgeInsets.only(bottom: 12),
      child: FormCard(
      padding: EdgeInsets.zero,
      child: ListTile(
        contentPadding: EdgeInsets.all(16),
        leading: CircleAvatar(
          radius: 28,
          backgroundColor: paciente.activo ? AppColors.azulCobalto : Colors.grey,
          child: Text(
            paciente.nombre.isNotEmpty ? paciente.nombre[0].toUpperCase() : '?',
            style: TextStyle(
              fontSize: 24,
              color: Colors.white,
              fontWeight: FontWeight.bold,
            ),
          ),
        ),
        title: Row(
          children: [
            Flexible(
              child: Text(
                paciente.nombre,
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                  color: paciente.activo ? null : Colors.grey,
                ),
              ),
            ),
            if (!paciente.activo) ...[
              SizedBox(width: 8),
              Container(
                padding: EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                decoration: BoxDecoration(
                  color: Colors.grey,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  'Inactivo',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ],
          ],
        ),
        subtitle: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(height: 4),
            Row(
              children: [
                Icon(Icons.phone, size: 14, color: Colors.grey[600]),
                SizedBox(width: 4),
                Text(
                  paciente.telefono,
                  style: TextStyle(color: Colors.grey[600]),
                ),
              ],
            ),
            SizedBox(height: 4),
            Text(
              '${paciente.consultas.length} consultas â€¢ ${paciente.ventas.length} compras',
              style: TextStyle(
                fontSize: 12,
                color: AppColors.azulReal,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
        trailing: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            IconButton(
              icon: Icon(Icons.chat, color: Color(0xFF25D366)),
              tooltip: 'Contactar por WhatsApp',
              onPressed: () => WhatsAppHelper.contactar(
                context,
                telefono: paciente.telefono,
                nombre: paciente.nombre,
              ),
            ),
            PopupMenuButton(
              itemBuilder: (context) => [
                PopupMenuItem(
                  value: 'ver',
                  child: ListTile(
                    leading: Icon(Icons.visibility, color: AppColors.azulCobalto),
                    title: Text('Ver detalles'),
                  ),
                ),
                PopupMenuItem(
                  value: 'eliminar',
                  child: ListTile(
                    leading: Icon(Icons.delete, color: Colors.red),
                    title: Text('Eliminar'),
                  ),
                ),
              ],
              onSelected: (value) {
                if (value == 'ver') {
                  _verDetalle(paciente);
                } else if (value == 'eliminar') {
                  _eliminarPaciente(paciente);
                }
              },
            ),
          ],
        ),
        onTap: () => _verDetalle(paciente),
      ),
      ),
    );
  }
}
