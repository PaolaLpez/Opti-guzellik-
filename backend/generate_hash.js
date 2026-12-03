/**
 * @fileoverview Utilidad CLI para generar hashes bcrypt de contraseñas en Óptica Güzellik.
 * Permite crear o rotar credenciales de usuarios en base de datos sin almacenar
 * contraseñas en texto plano dentro del repositorio.
 *
 * Uso:
 *   node generate_hash.js "TuContraseñaSegura123"
 */
const bcrypt = require('bcryptjs');

/**
 * Lee la contraseña desde los argumentos de línea de comandos, valida una longitud
 * mínima de 8 caracteres y emite por stdout su hash bcrypt con factor de costo 12.
 *
 * @returns {Promise<void>}
 */
async function main() {
  const password = process.argv[2];
  if (!password || password.length < 8) {
    console.error('Uso: node generate_hash.js "<contraseña>" (mínimo 8 caracteres)');
    process.exit(1);
  }
  const salt = await bcrypt.genSalt(12);
  const hash = await bcrypt.hash(password, salt);
  console.log(hash);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
