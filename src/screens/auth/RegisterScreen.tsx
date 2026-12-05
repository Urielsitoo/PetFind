// src/screens/auth/RegisterScreen.tsx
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
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  updateProfile,
  signOut,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../../config/firebase';
import { TermsModal } from './TermsModal';

// Evalúa la fuerza de la contraseña en tiempo real (0 a 4 niveles).
const evaluatePasswordStrength = (pwd: string) => {
  if (!pwd) {
    return { level: 0, label: '', color: '#E8DFCE', hint: '' };
  }

  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;
  if (pwd.length >= 14 && score === 4) score += 1;

  if (pwd.length < 6 || score <= 1) {
    return {
      level: 1,
      label: 'Débil',
      color: '#E53935',
      hint: 'Usa al menos 8 caracteres combinando letras y números',
    };
  }
  if (score === 2) {
    return {
      level: 2,
      label: 'Media',
      color: '#FB8C00',
      hint: 'Agrega mayúsculas y algún símbolo (@, #, $, !) para fortalecerla',
    };
  }
  if (score === 3 || score === 4) {
    return {
      level: 3,
      label: 'Fuerte',
      color: '#43A047',
      hint: 'Buena contraseña. Con 14+ caracteres alcanza nivel muy fuerte',
    };
  }
  return {
    level: 4,
    label: 'Muy fuerte',
    color: '#1B5E20',
    hint: 'Excelente nivel de seguridad',
  };
};

// Traduce errores técnicos de Firebase Auth a mensajes claros en español.
const getRegisterErrorMessage = (code?: string, message?: string) => {
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Este correo ya está registrado. Intenta iniciar sesión.';
    case 'auth/invalid-email':
      return 'El formato del correo electrónico no es válido.';
    case 'auth/weak-password':
      return 'La contraseña es demasiado débil. Usa al menos 6 caracteres.';
    case 'auth/network-request-failed':
      return 'Sin conexión a internet. Verifica tu red e intenta de nuevo.';
    case 'permission-denied':
      return 'Permiso denegado en Firestore. Revisa las reglas de la colección users.';
    default:
      return `Error (${code || 'desconocido'}): ${message || 'Intenta nuevamente.'}`;
  }
};

export default function RegisterScreen({ navigation }: any) {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [termsVisible, setTermsVisible] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verificationStep, setVerificationStep] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const strength = evaluatePasswordStrength(password);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  // Cuenta regresiva de 60 segundos para evitar reenvíos seguidos.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Limpia el @usuario en tiempo real (minúsculas, sin espacios ni símbolos raros).
  const handleUsernameChange = (text: string) => {
    const cleaned = text.toLowerCase().replace(/[^a-z0-9._]/g, '');
    setUsername(cleaned);
  };

  // Registra al usuario en Firebase Auth, crea su perfil en Firestore y manda verificación.
  const handleRegister = async () => {
    const cleanName = fullName.trim();
    const cleanUser = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanUser || !cleanEmail || !password || !confirmPassword) {
      Alert.alert('Campos incompletos', 'Por favor llena todos los campos obligatorios.');
      return;
    }

    if (cleanUser.length < 3) {
      Alert.alert('Usuario muy corto', 'Tu @usuario debe tener al menos 3 caracteres.');
      return;
    }

    if (!cleanEmail.includes('@')) {
      Alert.alert('Correo inválido', 'Ingresa un correo electrónico válido.');
      return;
    }

    if (password.length < 8) {
      Alert.alert('Contraseña corta', 'Tu contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Error', 'Las contraseñas no coinciden.');
      return;
    }

    if (!termsAccepted) {
      Alert.alert(
        'Términos y Condiciones',
        'Debes leer hasta el final y aceptar los Términos y Condiciones para crear tu cuenta.',
        [{ text: 'Leer ahora', onPress: () => setTermsVisible(true) }]
      );
      return;
    }

    setLoading(true);
    try {
      // 1. Crea primero el usuario en Firebase Auth (así ya tiene sesión para Firestore)
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });

      // 2. Guarda su perfil en Firestore (si Firestore bloquea, no tumba el registro)
      try {
        await setDoc(doc(db, 'users', cred.user.uid), {
          uid: cred.user.uid,
          fullName: cleanName,
          username: cleanUser,
          email: cleanEmail,
          bio: 'Amante de los animales y parte de la comunidad PetFind.',
          location: '',
          avatarUri: null,
          followersCount: 0,
          petsCount: 0,
          isPetsPrivate: false,
          termsAccepted: true,
          createdAt: serverTimestamp(),
        });
      } catch (firestoreErr) {
        console.warn('Perfil en Firestore pendiente:', firestoreErr);
      }

      await sendEmailVerification(cred.user);
      setVerificationStep(true);
      setCooldown(60);
    } catch (error: any) {
      Alert.alert('No se pudo registrar', getRegisterErrorMessage(error?.code, error?.message));
    } finally {
      setLoading(false);
    }
  };

  // Comprueba si el usuario ya tocó el enlace de verificación en su correo.
  const handleCheckVerified = async () => {
    setLoading(true);
    try {
      await auth.currentUser?.reload();
      if (auth.currentUser?.emailVerified) {
        navigation.replace('MainApp');
      } else {
        Alert.alert(
          'Aún sin verificar',
          'Todavía no aparece verificado tu correo. Abre el enlace que enviamos a tu bandeja o spam y vuelve a tocar este botón.'
        );
      }
    } catch {
      Alert.alert('Error', 'No se pudo comprobar el estado de verificación.');
    } finally {
      setLoading(false);
    }
  };

  // Reenvía el correo de verificación respetando la espera de 60 segundos.
  const handleResendVerification = async () => {
    if (!auth.currentUser || cooldown > 0) return;
    setLoading(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setCooldown(60);
      Alert.alert('Correo reenviado', 'Revisa nuevamente tu bandeja de entrada o spam.');
    } catch {
      Alert.alert('Espera un momento', 'No se pudo reenviar todavía. Intenta en unos segundos.');
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLogin = async () => {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await signOut(auth).catch(() => {});
    }
    navigation?.goBack();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View style={styles.logoClipContainer}>
              <Image
                source={require('../../../assets/logo.jpeg')}
                style={styles.logoImage}
                resizeMode="cover"
              />
            </View>
            <Text style={styles.title}>
              {verificationStep ? 'Verifica tu correo' : 'Crear Cuenta'}
            </Text>
            <Text style={styles.subtitle}>
              {verificationStep
                ? 'Un último paso para activar tu perfil en PetFind'
                : 'Únete a la comunidad para cuidar y encontrar mascotas'}
            </Text>
          </View>

          {verificationStep ? (
            <View style={styles.verifyCard}>
              <View style={styles.verifyIconCircle}>
                <Ionicons name="mail-unread-outline" size={34} color="#3D3425" />
              </View>

              <Text style={styles.verifyText}>
                Enviamos un enlace de verificación a{' '}
                <Text style={styles.verifyEmail}>{email.trim().toLowerCase()}</Text>. Ábrelo en tu
                correo para confirmar tu cuenta.
              </Text>

              <TouchableOpacity
                style={[styles.primaryButton, loading && styles.buttonDisabled]}
                disabled={loading}
                onPress={handleCheckVerified}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#FFF8DF" />
                ) : (
                  <Text style={styles.primaryButtonText}>Ya verifiqué, entrar a PetFind</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.secondaryButton,
                  (cooldown > 0 || loading) && styles.buttonDisabled,
                ]}
                disabled={cooldown > 0 || loading}
                onPress={handleResendVerification}
                activeOpacity={0.8}
              >
                <Text style={styles.secondaryButtonText}>
                  {cooldown > 0 ? `Reenviar enlace en ${cooldown}s` : 'Reenviar correo'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.cancelLinkBtn} onPress={handleBackToLogin}>
                <Text style={styles.loginLink}>Volver a Iniciar Sesión</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.form}>
                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Nombre completo</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ej. Carlos Mendoza"
                    placeholderTextColor="#A09382"
                    value={fullName}
                    onChangeText={setFullName}
                  />
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Nombre de usuario</Text>
                  <View style={styles.iconInputWrap}>
                    <Text style={styles.atPrefix}>@</Text>
                    <TextInput
                      style={styles.flexInput}
                      placeholder="tu_usuario"
                      placeholderTextColor="#A09382"
                      value={username}
                      onChangeText={handleUsernameChange}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="off"
                      textContentType="none"
                      maxLength={24}
                    />
                  </View>
                </View>

                <View style={styles.inputContainer}>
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
                    autoComplete="email"
                  />
                </View>

                <View style={styles.inputContainer}>
                  <View style={styles.labelRow}>
                    <Text style={styles.label}>Contraseña</Text>
                    {strength.level > 0 && (
                      <Text style={[styles.strengthLabel, { color: strength.color }]}>
                        {strength.label}
                      </Text>
                    )}
                  </View>

                  <View style={styles.iconInputWrap}>
                    <TextInput
                      style={styles.flexInput}
                      placeholder="Mínimo 8 caracteres"
                      placeholderTextColor="#A09382"
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                    />
                    <TouchableOpacity
                      onPress={() => setShowPassword((prev) => !prev)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#8C8275"
                      />
                    </TouchableOpacity>
                  </View>

                  {password.length > 0 && (
                    <View style={styles.strengthBox}>
                      <View style={styles.strengthBarsRow}>
                        {[1, 2, 3, 4].map((segment) => (
                          <View
                            key={segment}
                            style={[
                              styles.strengthSegment,
                              {
                                backgroundColor:
                                  strength.level >= segment ? strength.color : '#E8DFCE',
                              },
                            ]}
                          />
                        ))}
                      </View>
                      <Text style={styles.strengthHint}>{strength.hint}</Text>
                    </View>
                  )}
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.label}>Confirmar Contraseña</Text>
                  <View style={styles.iconInputWrap}>
                    <TextInput
                      style={styles.flexInput}
                      placeholder="Repite tu contraseña"
                      placeholderTextColor="#A09382"
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      secureTextEntry={!showConfirm}
                    />
                    <TouchableOpacity
                      onPress={() => setShowConfirm((prev) => !prev)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Ionicons
                        name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#8C8275"
                      />
                    </TouchableOpacity>
                  </View>

                  {confirmPassword.length > 0 && (
                    <Text
                      style={[
                        styles.matchText,
                        { color: passwordsMatch ? '#2E7D32' : '#E53935' },
                      ]}
                    >
                      {passwordsMatch
                        ? 'Las contraseñas coinciden'
                        : 'Las contraseñas aún no coinciden'}
                    </Text>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.termsRow}
                  onPress={() => setTermsVisible(true)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.checkbox, termsAccepted && styles.checkboxChecked]}>
                    {termsAccepted && <Ionicons name="checkmark" size={14} color="#FFF8DF" />}
                  </View>
                  <Text style={styles.termsText}>
                    He leído y acepto los{' '}
                    <Text style={styles.termsLink}>Términos y Condiciones</Text> de PetFind
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.primaryButton, loading && styles.buttonDisabled]}
                  disabled={loading}
                  onPress={handleRegister}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFF8DF" />
                  ) : (
                    <Text style={styles.primaryButtonText}>Crear cuenta y continuar</Text>
                  )}
                </TouchableOpacity>
              </View>

              <View style={styles.footer}>
                <Text style={styles.footerText}>¿Ya tienes una cuenta? </Text>
                <TouchableOpacity onPress={() => navigation?.goBack()}>
                  <Text style={styles.loginLink}>Inicia sesión</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </ScrollView>

        <TermsModal
          visible={termsVisible}
          onClose={() => setTermsVisible(false)}
          onAccept={() => {
            setTermsAccepted(true);
            setTermsVisible(false);
          }}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFF8DF',
  },
  container: {
    flex: 1,
    backgroundColor: '#FFF8DF',
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 30,
    justifyContent: 'space-between',
  },
  header: {
    alignItems: 'center',
    marginBottom: 8,
  },
  logoClipContainer: {
    width: 86,
    height: 86,
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  logoImage: {
    width: '122%',
    height: '122%',
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#3D3425',
  },
  subtitle: {
    fontSize: 13.5,
    color: '#6E6252',
    marginTop: 4,
    textAlign: 'center',
  },
  form: {
    gap: 13,
    marginVertical: 14,
  },
  inputContainer: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#3D3425',
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    borderRadius: 12,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    fontSize: 15,
    color: '#3D3425',
  },
  iconInputWrap: {
    height: 48,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  atPrefix: {
    fontSize: 16,
    fontWeight: '700',
    color: '#8C8275',
  },
  flexInput: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: '#3D3425',
  },
  strengthBox: {
    marginTop: 4,
    gap: 5,
  },
  strengthBarsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  strengthSegment: {
    flex: 1,
    height: 5,
    borderRadius: 3,
  },
  strengthLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  strengthHint: {
    fontSize: 11.5,
    color: '#6E6252',
  },
  matchText: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
    paddingVertical: 4,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#3D3425',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#3D3425',
  },
  termsText: {
    flex: 1,
    fontSize: 12.5,
    color: '#5C5142',
    lineHeight: 18,
  },
  termsLink: {
    color: '#C2A649',
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  primaryButton: {
    height: 52,
    backgroundColor: '#3D3425',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    elevation: 3,
    shadowColor: '#3D3425',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
  },
  primaryButtonText: {
    color: '#FFF8DF',
    fontSize: 15.5,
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
    marginTop: 10,
  },
  secondaryButtonText: {
    color: '#3D3425',
    fontSize: 13.5,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  verifyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    padding: 22,
    marginVertical: 16,
  },
  verifyIconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 14,
  },
  verifyText: {
    fontSize: 14,
    color: '#5C5142',
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 18,
  },
  verifyEmail: {
    fontWeight: '700',
    color: '#3D3425',
  },
  cancelLinkBtn: {
    alignItems: 'center',
    marginTop: 16,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 6,
  },
  footerText: {
    fontSize: 14,
    color: '#6E6252',
  },
  loginLink: {
    fontSize: 14,
    color: '#C2A649',
    fontWeight: 'bold',
  },
});