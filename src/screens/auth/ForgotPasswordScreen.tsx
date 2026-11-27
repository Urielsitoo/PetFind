// src/screens/auth/ForgotPasswordScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context'; // protege márgenes superiores
import { Ionicons } from '@expo/vector-icons'; // iconos vectoriales
import { sendPasswordResetEmail } from 'firebase/auth'; // envío oficial de recuperación en Firebase
import { auth } from '../../config/firebase'; // instancia configurada de Firebase Auth

// Traduce errores técnicos de Firebase Auth a mensajes claros en español.
const getResetErrorMessage = (code?: string) => {
  switch (code) {
    case 'auth/invalid-email':
      return 'El formato del correo electrónico no es válido.';
    case 'auth/user-not-found':
      return 'No encontramos ninguna cuenta registrada con ese correo.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos. Espera un par de minutos e inténtalo de nuevo.';
    case 'auth/network-request-failed':
      return 'Sin conexión a internet. Revisa tu red e inténtalo de nuevo.';
    default:
      return 'No se pudo enviar el correo de recuperación. Intenta nuevamente.';
  }
};

export const ForgotPasswordScreen = ({ navigation }: any) => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false); // cambia la vista al estado de confirmación
  const [cooldown, setCooldown] = useState(0); // temporizador de 60 segundos para evitar spam

  // Cuenta regresiva segundo a segundo mientras cooldown > 0.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Envía el enlace oficial de Firebase para restablecer la contraseña al correo indicado.
  const handleSendReset = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      Alert.alert('Correo inválido', 'Ingresa el correo electrónico con el que te registraste.');
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setEmailSent(true);
      setCooldown(60); // bloquea reenvíos durante 60 segundos
    } catch (error: any) {
      Alert.alert('No se pudo enviar', getResetErrorMessage(error?.code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Barra superior con botón circular para volver al Login. */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => navigation?.goBack()}
            activeOpacity={0.75}
          >
            <Ionicons name="chevron-back" size={24} color="#3D3425" />
          </TouchableOpacity>
          <Text style={styles.topTitle}>Recuperar contraseña</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          keyboardShouldPersistTaps="handled"
        >
          {/* Icono central ilustrativo de llave o correo enviado. */}
          <View style={styles.iconCircle}>
            <Ionicons
              name={emailSent ? 'mail-open-outline' : 'key-outline'}
              size={38}
              color="#3D3425"
            />
          </View>

          {!emailSent ? (
            /* PASO 1: Formulario para escribir el correo electrónico. */
            <View style={styles.card}>
              <Text style={styles.title}>¿Olvidaste tu contraseña?</Text>
              <Text style={styles.subtitle}>
                Escribe tu correo electrónico y te enviaremos un enlace seguro para crear una nueva
                contraseña.
              </Text>

              <Text style={styles.label}>Correo Electrónico</Text>
              <TextInput
                style={styles.input}
                placeholder="tu@correo.com"
                placeholderTextColor="#A09382"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />

              <TouchableOpacity
                style={[styles.primaryButton, loading && styles.buttonDisabled]}
                disabled={loading}
                onPress={handleSendReset}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#FFF8DF" />
                ) : (
                  <Text style={styles.primaryButtonText}>Enviar enlace de recuperación</Text>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            /* PASO 2: Confirmación de envío con botón Reenviar (espera 60s) y regreso al Login. */
            <View style={styles.card}>
              <Text style={styles.title}>¡Revisa tu correo!</Text>
              <Text style={styles.subtitle}>
                Enviamos las instrucciones para restablecer tu contraseña a{' '}
                <Text style={styles.emailHighlight}>{email.trim().toLowerCase()}</Text>. Revisa
                también tu carpeta de spam o correo no deseado.
              </Text>

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => navigation?.goBack()}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryButtonText}>Volver a Iniciar Sesión</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.secondaryButton,
                  (cooldown > 0 || loading) && styles.buttonDisabled,
                ]}
                disabled={cooldown > 0 || loading}
                onPress={handleSendReset}
                activeOpacity={0.8}
              >
                <Text style={styles.secondaryButtonText}>
                  {cooldown > 0
                    ? `Reenviar correo en ${cooldown}s`
                    : 'Reenviar correo de recuperación'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFF8DF',
  },
  container: {
    flex: 1,
    backgroundColor: '#FFF8DF',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#3D3425',
  },
  scrollContainer: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center',
  },
  iconCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    padding: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#3D3425',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13.5,
    color: '#6E6252',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  emailHighlight: {
    fontWeight: '700',
    color: '#3D3425',
  },
  label: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#3D3425',
    marginBottom: 6,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    borderRadius: 12,
    paddingHorizontal: 16,
    backgroundColor: '#FFFDF7',
    fontSize: 15,
    color: '#3D3425',
    marginBottom: 16,
  },
  primaryButton: {
    height: 50,
    backgroundColor: '#3D3425',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFF8DF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  secondaryButton: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#F5EFE0',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  secondaryButtonText: {
    color: '#3D3425',
    fontSize: 13.5,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});