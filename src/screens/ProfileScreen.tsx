import React from 'react';
import { StyleSheet, Text, View, SafeAreaView, TouchableOpacity, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function ProfileScreen({ navigation }: any) {

  // Función para cerrar sesión y borrar el archivo JSON local
  const handleCerrarSesion = async () => {
    try {
      // Borramos la sesión guardada en el dispositivo
      await AsyncStorage.removeItem('@sesion_usuario');
      
      Alert.alert('Sesión cerrada', 'Has cerrado sesión exitosamente.', [
        {
          text: 'OK',
          onPress: () => {
            // Obtenemos el navegador raíz para salir del menú de pestañas y mandar al Login de inmediato
            const rootNav = navigation.getParent() || navigation;
            if (rootNav?.navigate) {
              rootNav.navigate('Login');
            } else if (navigation?.navigate) {
              navigation.navigate('Login');
            }
          },
        },
      ]);
    } catch (error) {
      Alert.alert('Error', 'No se pudo cerrar la sesión.');
      console.log('Error al cerrar sesión:', error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Mi Perfil 👤</Text>
        <Text style={styles.subtitle}>Configuración y tus publicaciones</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Usuario Activo</Text>
        <Text style={styles.cardText}>Sesión local persistente activa en PetFind.</Text>
        
        {/* Botón de Cerrar Sesión original */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleCerrarSesion}>
          <Text style={styles.logoutButtonText}>Cerrar Sesión</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#FFF8DF', 
    paddingHorizontal: 16 
  },
  header: { 
    marginTop: 15, 
    marginBottom: 15 
  },
  title: { 
    fontSize: 28, 
    fontWeight: 'bold', 
    color: '#3D3425' 
  },
  subtitle: { 
    fontSize: 15, 
    color: '#6E6252', 
    marginTop: 2 
  },
  card: { 
    backgroundColor: '#FFF', 
    borderRadius: 16, 
    padding: 20, 
    shadowColor: '#000', 
    shadowOpacity: 0.05, 
    shadowRadius: 8, 
    elevation: 2,
    borderWidth: 1,
    borderColor: '#E8DFCE',
  },
  cardTitle: { 
    fontSize: 18, 
    fontWeight: '600', 
    marginBottom: 6, 
    color: '#3D3425' 
  },
  cardText: { 
    fontSize: 14, 
    color: '#6E6252',
    marginBottom: 20,
  },
  logoutButton: {
    height: 48,
    backgroundColor: '#E53935', 
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#E53935',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  logoutButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});