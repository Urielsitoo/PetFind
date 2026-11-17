import * as SQLite from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy'; // <--- Usamos el submódulo legacy para evitar el error

// ==========================================
// PARTE 1: SQLITE (Base de datos local)
// ==========================================

// Abre o crea la base de datos local en el dispositivo
const db = SQLite.openDatabaseSync('petfind_local.db');

export const initSQLiteDatabase = () => {
  // Creamos la tabla de configuración local
  db.execSync(`
    CREATE TABLE IF NOT EXISTS configuracion (
      id INTEGER PRIMARY KEY AUTOINCREMENT, 
      clave TEXT, 
      valor TEXT
    );
  `);
  console.log('--- SQLITE: Base de datos y tabla inicializadas ---');
};

// ESCRITURA (INSERT) - Retorna el ID de inserción para comprobar que se guardó
export const guardarDatoSQLite = (clave: string, valor: string) => {
  initSQLiteDatabase();
  const statement = db.prepareSync('INSERT INTO configuracion (clave, valor) VALUES (?, ?)');
  try {
    const result = statement.executeSync(clave, valor);
    console.log('--- SQLITE: Escritura exitosa ---');
    console.log('ID de inserción generado:', result.lastInsertRowId);
    return result.lastInsertRowId;
  } finally {
    statement.finalizeSync();
  }
};

// LECTURA (SELECT) - Obtiene todos los registros guardados localmente
export const leerDatosSQLite = () => {
  initSQLiteDatabase();
  const registros = db.getAllSync('SELECT * FROM configuracion');
  console.log('--- SQLITE: Lectura exitosa ---');
  console.log('Registros locales:', registros);
  return registros;
};


// ==========================================
// PARTE 2: MANEJO DE ARCHIVOS JSON LOCALES
// ==========================================

const jsonUri = FileSystem.documentDirectory + 'config_app.json';

// Inicializar el JSON si no existe
const asegurarJsonExiste = async () => {
  const archivoInfo = await FileSystem.getInfoAsync(jsonUri);
  if (!archivoInfo.exists) {
    const datosIniciales = {
      usuario: 'Administrador',
      tema: 'claro',
      passwordHash: '$2a$10$EjemploHashOriginal123'
    };
    await FileSystem.writeAsStringAsync(jsonUri, JSON.stringify(datosIniciales, null, 2));
  }
};

// EDICIÓN PARCIAL DE UN JSON (Modifica SOLO un campo sin borrar el resto)
export const actualizarCampoJsonParcial = async (nuevaPasswordHash: string) => {
  try {
    await asegurarJsonExiste();

    // 1. Leemos el archivo actual completo
    const contenidoActualStr = await FileSystem.readAsStringAsync(jsonUri);
    const objetoJson = JSON.parse(contenidoActualStr);

    console.log('JSON antes de editar:', objetoJson);

    // 2. Modificamos ÚNICAMENTE el campo objetivo (ej. el password) sin tocar los demás
    objetoJson.passwordHash = nuevaPasswordHash;

    // 3. Volvemos a guardar el archivo con el cambio integrado
    await FileSystem.writeAsStringAsync(jsonUri, JSON.stringify(objetoJson, null, 2));

    console.log('--- JSON: Edición parcial exitosa ---');
    console.log('JSON actualizado (demás campos intactos):', objetoJson);
    return objetoJson;
  } catch (error) {
    console.error('Error al actualizar parcialmente el JSON:', error);
    throw error;
  }
};