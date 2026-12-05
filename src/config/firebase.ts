// src/config/firebase.ts
import { initializeApp, getApps, getApp } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import { getFirestore } from 'firebase/firestore'; // base de datos Cloud Firestore
import AsyncStorage from '@react-native-async-storage/async-storage'; // mantiene la sesión guardada al cerrar la app

// Tus credenciales reales de Firebase (PetFindApp)
const firebaseConfig = {
  apiKey: 'AIzaSyA3UC7q_GIbqF9dB720NtIqkACWLy5UGTo',
  authDomain: 'petfind-85bef.firebaseapp.com',
  projectId: 'petfind-85bef',
  storageBucket: 'petfind-85bef.firebasestorage.app',
  messagingSenderId: '776360590405',
  appId: '1:776360590405:web:74415527a0eaf924d3772c',
};

// Inicializar app de Firebase sin duplicarla al recargar en Expo
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Inicializar Auth con persistencia en AsyncStorage (con respaldo seguro para recargas rápidas)
let authInstance: firebaseAuth.Auth;
try {
  const getReactNativePersistence = (firebaseAuth as any).getReactNativePersistence;
  if (typeof getReactNativePersistence === 'function') {
    authInstance = firebaseAuth.initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } else {
    authInstance = firebaseAuth.getAuth(app);
  }
} catch {
  // Si Auth ya estaba inicializado por Fast Refresh, reutiliza la instancia activa
  authInstance = firebaseAuth.getAuth(app);
}

export const auth = authInstance;

// Inicializar Cloud Firestore para guardar perfiles, publicaciones y mascotas
export const db = getFirestore(app);