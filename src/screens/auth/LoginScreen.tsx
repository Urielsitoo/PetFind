// src/screens/auth/LoginScreen.tsx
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
import { FontAwesome, AntDesign, Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import * as Facebook from 'expo-auth-session/providers/facebook';
import { makeRedirectUri, useAuthRequest } from 'expo-auth-session';
import {
  signInWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  GoogleAuthProvider,
  FacebookAuthProvider,
  GithubAuthProvider,
  signInWithCredential,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../../config/firebase';
import { TermsModal } from './TermsModal';

WebBrowser.maybeCompleteAuthSession();

// =========================================================================
// CREDENCIALES OAUTH (Google, Facebook y GitHub)
// =========================================================================
const GOOGLE_WEB_CLIENT_ID =
  '776360590405-it7ioqqihhoe5bgks32uoqrohg2na7ed.apps.googleusercontent.com';
const GOOGLE_ANDROID_CLIENT_ID =
  '776360590405-tl3ub121k5t821diev2kmiij97maojm9.apps.googleusercontent.com';
const FACEBOOK_APP_ID = '1909788990044884';
const GITHUB_CLIENT_ID = 'Ov23liKcgaOxgEa7qjRe';
const GITHUB_CLIENT_SECRET = '0c84d7bb9c7da430a925056b36f9ec40e5250737';

const GITHUB_DISCOVERY = {
  authorizationEndpoint: 'https://github.com/login/oauth/authorize',
  tokenEndpoint: 'https://github.com/login/oauth/access_token',
};

// Traduce errores comunes de Firebase Auth a español claro.
const getLoginErrorMessage = (code?: string) => {
  switch (code) {
    case 'auth/invalid-email':
      return 'El formato del correo electrónico no es válido.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Correo o contraseña incorrectos. Verifica tus datos.';
    case 'auth/account-exists-with-different-credential':
      return 'Ya existe una cuenta con ese correo usando otro método de acceso.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos fallidos. Espera unos minutos o recupera tu contraseña.';
    case 'auth/network-request-failed':
      return 'Sin conexión a internet. Revisa tu red e inténtalo de nuevo.';
    default:
      return 'No se pudo iniciar sesión. Intenta nuevamente.';
  }
};

// Crea automáticamente el perfil en Firestore si el usuario entra por primera vez con red social.
const ensureSocialProfile = async (user: User) => {
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) return;

    const baseName = user.displayName || 'Usuario PetFind';
    const rawHandle = (user.email?.split('@')[0] || baseName)
      .toLowerCase()
      .replace(/[^a-z0-9._]/g, '');
    const uniqueHandle = `${rawHandle || 'petfind'}_${user.uid.slice(0, 4)}`;

    await setDoc(userRef, {
      uid: user.uid,
      fullName: baseName,
      username: uniqueHandle,
      email: user.email || '',
      bio: 'Amante de los animales y parte de la comunidad PetFind.',
      location: '',
      avatarUri: user.photoURL || null,
      followersCount: 0,
      petsCount: 0,
      isPetsPrivate: false,
      termsAccepted: true,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('No se pudo sincronizar perfil social en Firestore:', err);
  }
};

export const LoginScreen = ({ navigation }: any) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsVisible, setTermsVisible] = useState(false);
  const [pendingAction, setPendingAction] = useState<
    null | 'email' | 'google' | 'facebook' | 'github'
  >(null);

  // Hooks OAuth nativos de Expo para Google, Facebook y GitHub.
  const [, googleResponse, promptGoogle] = Google.useIdTokenAuthRequest({
    clientId: GOOGLE_WEB_CLIENT_ID,
    androidClientId: GOOGLE_ANDROID_CLIENT_ID,
  });

  const facebookRedirectUri = makeRedirectUri({
    scheme: `fb${FACEBOOK_APP_ID}`,
    path: 'authorize',
  });

  const [, facebookResponse, promptFacebook] = Facebook.useAuthRequest({
    clientId: FACEBOOK_APP_ID,
    redirectUri: facebookRedirectUri,
  });

  const githubRedirectUri = makeRedirectUri({ scheme: 'petfind' });
  const [, githubResponse, promptGithub] = useAuthRequest(
    {
      clientId: GITHUB_CLIENT_ID,
      scopes: ['read:user', 'user:email'],
      redirectUri: githubRedirectUri,
    },
    GITHUB_DISCOVERY
  );

  // Completa el inicio de sesión cuando Google devuelve el id_token.
  useEffect(() => {
    if (googleResponse?.type === 'success') {
      const idToken = googleResponse.params?.id_token;
      if (!idToken) return;
      (async () => {
        setLoading(true);
        try {
          const credential = GoogleAuthProvider.credential(idToken);
          const result = await signInWithCredential(auth, credential);
          await ensureSocialProfile(result.user);
          navigation.replace('MainApp');
        } catch (error: any) {
          Alert.alert('Error con Google', getLoginErrorMessage(error?.code));
        } finally {
          setLoading(false);
        }
      })();
    }
  }, [googleResponse, navigation]);

  // Completa el inicio de sesión cuando Facebook devuelve el access_token.
  useEffect(() => {
    if (facebookResponse?.type === 'success') {
      const accessToken = facebookResponse.authentication?.accessToken;
      if (!accessToken) return;
      (async () => {
        setLoading(true);
        try {
          const credential = FacebookAuthProvider.credential(accessToken);
          const result = await signInWithCredential(auth, credential);
          await ensureSocialProfile(result.user);
          navigation.replace('MainApp');
        } catch (error: any) {
          Alert.alert('Error con Facebook', getLoginErrorMessage(error?.code));
        } finally {
          setLoading(false);
        }
      })();
    }
  }, [facebookResponse, navigation]);

  // Intercambia el código de GitHub por token e inicia sesión en Firebase.
  useEffect(() => {
    if (githubResponse?.type === 'success' && githubResponse.params?.code) {
      const code = githubResponse.params.code;
      (async () => {
        setLoading(true);
        try {
          const tokenRes = await fetch(GITHUB_DISCOVERY.tokenEndpoint, {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              client_id: GITHUB_CLIENT_ID,
              client_secret: GITHUB_CLIENT_SECRET,
              code,
              redirect_uri: githubRedirectUri,
            }),
          });
          const tokenData = await tokenRes.json();
          if (!tokenData.access_token) {
            throw new Error('No se recibió el token de GitHub.');
          }
          const credential = GithubAuthProvider.credential(tokenData.access_token);
          const result = await signInWithCredential(auth, credential);
          await ensureSocialProfile(result.user);
          navigation.replace('MainApp');
        } catch (error: any) {
          Alert.alert('Error con GitHub', getLoginErrorMessage(error?.code));
        } finally {
          setLoading(false);
        }
      })();
    }
  }, [githubResponse, githubRedirectUri, navigation]);

  // Inicio de sesión con correo y contraseña en Firebase Auth.
  const executeEmailLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      Alert.alert('Campos incompletos', 'Ingresa tu correo electrónico y tu contraseña.');
      return;
    }

    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);

      if (!cred.user.emailVerified) {
        Alert.alert(
          'Verifica tu correo',
          'Tu cuenta aún no está verificada. Revisa tu bandeja de entrada o spam.',
          [
            {
              text: 'Reenviar correo',
              onPress: async () => {
                try {
                  await sendEmailVerification(cred.user);
                  Alert.alert('Enviado', 'Te enviamos un nuevo correo de verificación.');
                } catch {
                  Alert.alert('Espera un momento', 'Intenta reenviar en unos segundos.');
                } finally {
                  await signOut(auth).catch(() => {});
                }
              },
            },
            {
              text: 'Entendido',
              style: 'cancel',
              onPress: () => signOut(auth).catch(() => {}),
            },
          ]
        );
        return;
      }

      navigation.replace('MainApp');
    } catch (error: any) {
      Alert.alert('Error al iniciar sesión', getLoginErrorMessage(error?.code));
    } finally {
      setLoading(false);
    }
  };

  // Dispara el flujo OAuth del proveedor elegido.
  const executeSocialLogin = (provider: 'google' | 'facebook' | 'github') => {
    if (provider === 'google') {
      promptGoogle();
    } else if (provider === 'facebook') {
      promptFacebook();
    } else if (provider === 'github') {
      promptGithub();
    }
  };

  // Exige aceptar Términos y Condiciones antes de iniciar sesión manual o social.
  const requestLogin = (action: 'email' | 'google' | 'facebook' | 'github') => {
    if (action === 'email' && (!email.trim() || !password)) {
      Alert.alert('Campos incompletos', 'Ingresa tu correo electrónico y tu contraseña.');
      return;
    }

    if (!termsAccepted) {
      setPendingAction(action);
      setTermsVisible(true);
      return;
    }

    if (action === 'email') executeEmailLogin();
    else executeSocialLogin(action);
  };

  const handleAcceptTerms = () => {
    setTermsAccepted(true);
    setTermsVisible(false);

    if (pendingAction === 'email') {
      executeEmailLogin();
    } else if (pendingAction) {
      executeSocialLogin(pendingAction);
    }
    setPendingAction(null);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.logoClipContainer}>
            <Image
              source={require('../../../assets/logo.jpeg')}
              style={styles.logoImage}
              resizeMode="cover"
            />
          </View>
          <Text style={styles.title}>PetFind</Text>
          <Text style={styles.subtitle}>
            La comunidad que une, protege y cuida a cada mascota
          </Text>

          <View style={styles.marketingPillsRow}>
            <View style={styles.marketingPill}>
              <Ionicons name="location-outline" size={13} color="#3D3425" />
              <Text style={styles.marketingPillText}>Mapa en vivo</Text>
            </View>
            <View style={styles.marketingPill}>
              <Ionicons name="heart-outline" size={13} color="#3D3425" />
              <Text style={styles.marketingPillText}>Adopción</Text>
            </View>
            <View style={styles.marketingPill}>
              <Ionicons name="medkit-outline" size={13} color="#3D3425" />
              <Text style={styles.marketingPillText}>Expediente</Text>
            </View>
          </View>
        </View>

        <View style={styles.form}>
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
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Contraseña</Text>
            <View style={styles.passwordInputWrap}>
              <TextInput
                style={styles.passwordInput}
                placeholder="••••••••"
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
          </View>

          <TouchableOpacity
            onPress={() => navigation?.navigate('ForgotPassword')}
            style={styles.forgotButton}
          >
            <Text style={styles.forgotText}>¿Olvidaste tu contraseña?</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.termsRow}
            onPress={() => setTermsVisible(true)}
            activeOpacity={0.8}
          >
            <View style={[styles.checkbox, termsAccepted && styles.checkboxChecked]}>
              {termsAccepted && <Ionicons name="checkmark" size={14} color="#FFF8DF" />}
            </View>
            <Text style={styles.termsText}>
              Acepto los <Text style={styles.termsLink}>Términos y Condiciones</Text> de PetFind
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.primaryButton, loading && { opacity: 0.65 }]}
            disabled={loading}
            onPress={() => requestLogin('email')}
          >
            {loading ? (
              <ActivityIndicator color="#FFF8DF" />
            ) : (
              <Text style={styles.primaryButtonText}>Iniciar Sesión</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.socialSection}>
          <View style={styles.dividerContainer}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>O continúa con</Text>
            <View style={styles.dividerLine} />
          </View>

          <View style={styles.socialButtonsRow}>
            <TouchableOpacity
              style={styles.socialButton}
              disabled={loading}
              onPress={() => requestLogin('google')}
            >
              <AntDesign name="google" size={18} color="#EA4335" />
              <Text style={styles.socialButtonText}>Google</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.socialButton}
              disabled={loading}
              onPress={() => requestLogin('facebook')}
            >
              <FontAwesome name="facebook" size={18} color="#1877F2" />
              <Text style={styles.socialButtonText}>Facebook</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.socialButton}
              disabled={loading}
              onPress={() => requestLogin('github')}
            >
              <FontAwesome name="github" size={18} color="#24292E" />
              <Text style={styles.socialButtonText}>GitHub</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>¿No tienes cuenta? </Text>
          <TouchableOpacity onPress={() => navigation?.navigate('Register')}>
            <Text style={styles.registerLink}>Regístrate aquí</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <TermsModal
        visible={termsVisible}
        onClose={() => {
          setTermsVisible(false);
          setPendingAction(null);
        }}
        onAccept={handleAcceptTerms}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF8DF',
  },
  scrollContainer: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'space-between',
  },
  header: {
    marginTop: 20,
    alignItems: 'center',
  },
  logoClipContainer: {
    width: 110,
    height: 110,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  logoImage: {
    width: '122%',
    height: '122%',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#3D3425',
  },
  subtitle: {
    fontSize: 14,
    color: '#6E6252',
    marginTop: 4,
    textAlign: 'center',
  },
  marketingPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  marketingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F5EFE0',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  marketingPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#3D3425',
  },
  form: {
    gap: 14,
    marginVertical: 16,
  },
  inputContainer: {
    gap: 6,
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
  passwordInputWrap: {
    height: 48,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    borderRadius: 12,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: '#3D3425',
  },
  forgotButton: {
    alignSelf: 'flex-end',
  },
  forgotText: {
    fontSize: 13,
    color: '#C2A649',
    fontWeight: '600',
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  checkbox: {
    width: 21,
    height: 21,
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
    color: '#6E6252',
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
    shadowColor: '#3D3425',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 3,
  },
  primaryButtonText: {
    color: '#FFF8DF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  socialSection: {
    marginVertical: 10,
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E8DFCE',
  },
  dividerText: {
    marginHorizontal: 12,
    fontSize: 12,
    color: '#8C8275',
    fontWeight: '500',
  },
  socialButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  socialButton: {
    flex: 1,
    flexDirection: 'row',
    height: 44,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  socialButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3D3425',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 10,
  },
  footerText: {
    fontSize: 14,
    color: '#6E6252',
  },
  registerLink: {
    fontSize: 14,
    color: '#C2A649',
    fontWeight: 'bold',
  },
});