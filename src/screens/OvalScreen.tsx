import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, SafeAreaView, Animated, Dimensions } from 'react-native';
import { Accelerometer } from 'expo-sensors'; // librería que instalé para el sensor de movimiento
import { useAnimation } from '../context/AnimationContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window'); // saco las medidas de la pantalla

const OVAL_WIDTH = 160;
const OVAL_HEIGHT = 80;

// límites para saber dónde están las orillas del cel y que no se salga el óvalo
const MAX_X = (SCREEN_WIDTH - OVAL_WIDTH) / 2;
const MAX_Y = (SCREEN_HEIGHT - OVAL_HEIGHT - 160) / 2;

export default function OvalScreen() {
  const { count, rotation } = useAnimation(); // jalo el contador y el giro del context para que no se reinicien

  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;

  // guardo posición, velocidad y la fuerza con la que agito el cel
  const pos = useRef({ x: 0, y: 0 });
  const vel = useRef({ vx: 0, vy: 0 });
  const accel = useRef({ ax: 0, ay: 0 });

  useEffect(() => {
    Accelerometer.setUpdateInterval(16); // qué tan rápido lee el sensor 

    const subscription = Accelerometer.addListener(({ x, y }) => {
      accel.current = { ax: x, ay: y }; // guarda hacia dónde estoy moviendo el teléfono
    });

    const physicsLoop = setInterval(() => {
      const { ax, ay } = accel.current;

      // le sumo la fuerza del movimiento a la velocidad
      vel.current.vx += ax * 4.5;
      vel.current.vy += -ay * 4.5;

      // poquita velocidad poco a poco para que se frene si dejo de agitar
      vel.current.vx *= 0.94;
      vel.current.vy *= 0.94;

      pos.current.x += vel.current.vx;
      pos.current.y += vel.current.vy;

      // si choca en los lados (izquierda o derecha), le invierto la velocidad con negativo para que rebote
      if (pos.current.x > MAX_X) {
        pos.current.x = MAX_X;
        vel.current.vx *= -0.85;
      } else if (pos.current.x < -MAX_X) {
        pos.current.x = -MAX_X;
        vel.current.vx *= -0.85;
      }

      // lo mismo pero cuando choca arriba o abajo
      if (pos.current.y > MAX_Y) {
        pos.current.y = MAX_Y;
        vel.current.vy *= -0.85;
      } else if (pos.current.y < -MAX_Y) {
        pos.current.y = -MAX_Y;
        vel.current.vy *= -0.85;
      }

      // actualiza la posición del óvalo en la pantalla
      translateX.setValue(pos.current.x);
      translateY.setValue(pos.current.y);
    }, 16);

    return () => {
      subscription && subscription.remove(); // apaga el sensor si cierro esto
      clearInterval(physicsLoop);
    };
  }, [translateX, translateY]);

  const spin = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'], // convierte el valor a grados para que dé toda la vuelta
  });

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.counterContainer}>
        <Text style={styles.counterText}>{count}</Text>
      </View>

      <View style={styles.centerContainer}>
        <Animated.View
          style={[
            styles.oval,
            {
              // aquí junto el movimiento en X y Y con el giro al mismo tiempo
              transform: [
                { translateX: translateX },
                { translateY: translateY },
                { rotate: spin },
              ],
            },
          ]}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF8DF' },
  counterContainer: { 
    position: 'absolute', // deja el contador fijo arriba sin que le afecte el movimiento del óvalo
    top: 50, 
    left: 24, 
    zIndex: 20 
  },
  counterText: { fontSize: 40, fontWeight: 'bold', color: '#3D3425' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  oval: {
    width: OVAL_WIDTH,
    height: OVAL_HEIGHT,
    backgroundColor: '#3D3425',
    borderRadius: 100, // le da la forma de óvalo
    borderWidth: 2,
    borderColor: '#E8DFCE',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
});