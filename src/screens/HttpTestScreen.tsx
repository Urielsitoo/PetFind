// src/screens/HttpTestScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Alert,
  SafeAreaView,
} from 'react-native';
import { 
  getPublications, 
  createPublication, 
  updatePublication, 
  patchPublication,
  deletePublication 
} from '../services/apiService';
import { Publication } from '../models/Publication';

export default function HttpTestScreen() {
  const [data, setData] = useState<Publication[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Ejecutar Verbo GET al cargar
  const cargarDatos = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const resultado = await getPublications();
      setData(resultado);
    } catch (error: any) {
      setErrorMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  // Probar Verbo POST (Crear)
  const handlePost = async () => {
    try {
      setLoading(true);
      const nueva = await createPublication('Parque Hundido', 'Se encontró perrito Poodle asustado.');
      setData([nueva, ...data]);
      Alert.alert('Éxito (POST)', 'Publicación creada y procesada correctamente.');
    } catch (error: any) {
      Alert.alert('Fallo en petición', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Probar Verbo PUT (Actualizar registro completo)
  const handlePut = async () => {
    if (data.length === 0) return;
    try {
      setLoading(true);
      const actualizada = await updatePublication(
        data[0].id, 
        'Zona Norte (Actualizado)', 
        'Mascota encontrada a salvo con su familia.'
      );
      setData(data.map(item => (item.id === actualizada.id ? actualizada : item)));
      Alert.alert('Éxito (PUT)', 'Publicación actualizada correctamente.');
    } catch (error: any) {
      Alert.alert('Fallo en petición', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Probar Verbo PATCH (Alterar un solo campo)
  const handlePatch = async () => {
    if (data.length === 0) return;
    try {
      setLoading(true);
      const parchada = await patchPublication(
        data[0].id, 
        'ESTATUS: Urgente, requiere atención médica.'
      );
      setData(data.map(item => (item.id === parchada.id ? parchada : item)));
      Alert.alert('Éxito (PATCH)', 'Campo alterado exitosamente con PATCH.');
    } catch (error: any) {
      Alert.alert('Fallo en petición', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Probar Verbo DELETE (Borrar el primer elemento)
  const handleDelete = async () => {
    if (data.length === 0) return;
    try {
      setLoading(true);
      const idABorrar = data[0].id;
      await deletePublication(idABorrar);
      setData(data.filter(item => item.id !== idABorrar));
      Alert.alert('Éxito (DELETE)', 'Publicación eliminada correctamente.');
    } catch (error: any) {
      Alert.alert('Fallo en petición', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Gestión de Publicaciones 🌐</Text>
      <Text style={styles.subtitle}>Práctica de servicios y procesamiento de datos</Text>

      {/* Botonera de Verbos HTTP (POST, PUT, PATCH, DELETE) */}
      <View style={styles.buttonRow}>
        <TouchableOpacity style={[styles.btn, styles.btnPost]} onPress={handlePost}>
          <Text style={styles.btnText}>POST</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, styles.btnPut]} onPress={handlePut}>
          <Text style={styles.btnText}>PUT</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, styles.btnPatch]} onPress={handlePatch}>
          <Text style={styles.btnText}>PATCH</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, styles.btnDelete]} onPress={handleDelete}>
          <Text style={styles.btnText}>DELETE</Text>
        </TouchableOpacity>
      </View>

      {/* Manejo de Carga y Errores */}
      {loading && <ActivityIndicator size="large" color="#3D3425" style={{ marginVertical: 20 }} />}
      
      {errorMessage ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>⚠️ Error en la petición:</Text>
          <Text style={styles.errorSubtext}>{errorMessage}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={cargarDatos}>
            <Text style={styles.retryText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.cardId}>ID: {item.id}</Text>
              <Text style={styles.cardTitle}>📍 {item.ubicacion}</Text>
              <Text style={styles.cardDetail}>📝 {item.detalle}</Text>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF8DF', padding: 16 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#3D3425', marginTop: 10 },
  subtitle: { fontSize: 14, color: '#6E6252', marginBottom: 15 },
  buttonRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15, gap: 4 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center', elevation: 2 },
  btnPost: { backgroundColor: '#2E7D32' },
  btnPut: { backgroundColor: '#ED6C02' },
  btnPatch: { backgroundColor: '#0288D1' },
  btnDelete: { backgroundColor: '#D32F2F' },
  btnText: { color: '#FFF', fontWeight: 'bold', fontSize: 12 },
  card: { backgroundColor: '#FFF', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E8DFCE', elevation: 2 },
  cardId: { fontSize: 12, fontWeight: 'bold', color: '#A09382', marginBottom: 4 },
  cardTitle: { fontSize: 16, fontWeight: 'bold', color: '#3D3425', marginBottom: 6 },
  cardDetail: { fontSize: 14, color: '#6E6252' },
  errorContainer: { padding: 20, backgroundColor: '#FFEBEE', borderRadius: 12, alignItems: 'center', marginTop: 20 },
  errorText: { color: '#C62828', fontWeight: 'bold', fontSize: 16 },
  errorSubtext: { color: '#555', textAlign: 'center', marginVertical: 8 },
  retryBtn: { backgroundColor: '#C62828', paddingHorizontal: 20, paddingVertical: 8, borderRadius: 8, marginTop: 10 },
  retryText: { color: '#FFF', fontWeight: 'bold' }
});