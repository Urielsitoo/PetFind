import React, { useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator, Image } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const SplashScreen = ({ navigation }: any) => {
  useEffect(() => {
    const verificarSesionProfesor = async () => {
      try {
        const jsonValue = await AsyncStorage.getItem('@sesion_usuario');

        setTimeout(() => {
          if (jsonValue !== null) {
            const sesion = JSON.parse(jsonValue);

            // 2ª Vez (Tras registro): Si visitas es 1, obliga a mostrar el Login[cite: 10]
            if (sesion.visitas === 1) {
              navigation.replace('Login');
            } else {
              // 3ª Vez en adelante: Entra directo al Inicio sin pedir login[cite: 10]
              navigation.replace('MainApp');
            }
          } else {
            navigation.replace('Login');
          }
        }, 2000);
      } catch (e) {
        navigation.replace('Login');
      }
    };

    verificarSesionProfesor();
  }, [navigation]);

  return (
    <View style={styles.container}>
      {/* Contenedor que recorta las esquinas blancas del logo */}
      <View style={styles.logoClipContainer}>
        <Image
          source={require('../../assets/logo.jpeg')}
          style={styles.logoImage}
          resizeMode="cover"
        />
      </View>

      <ActivityIndicator size="large" color="#3D3425" style={styles.loader} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF8DF', // Fondo crema unificado[cite: 10]
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoClipContainer: {
    width: 220,
    height: 220,
    borderRadius: 45,
    overflow: 'hidden', // Oculta los bordes blancos externos[cite: 10]
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: '122%', // Escala levemente para sacar los bordes blancos de la vista[cite: 10]
    height: '122%',
  },
  loader: {
    position: 'absolute',
    bottom: 60,
  },
});