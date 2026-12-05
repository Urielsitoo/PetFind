import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Image } from 'react-native';

export const SplashScreen = ({ navigation }: any) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      navigation.replace('Login');
    }, 2000);

    return () => clearTimeout(timer);
  }, [navigation]);

  return (
    <View style={styles.container}>
      <View style={styles.logoClipContainer}>
        <Image
          source={require('../../assets/logo.jpeg')}
          style={styles.logoImage}
          resizeMode="cover"
        />
      </View>

      <Text style={styles.title}>PetFind</Text>

      <ActivityIndicator size="large" color="#3D3425" style={styles.loader} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF8DF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoClipContainer: {
    width: 200,
    height: 200,
    borderRadius: 45,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: '122%',
    height: '122%',
  },
  title: {
    fontSize: 34,
    fontWeight: 'bold',
    color: '#3D3425',
    marginTop: 18,
    letterSpacing: 1,
  },
  loader: {
    position: 'absolute',
    bottom: 60,
  },
});