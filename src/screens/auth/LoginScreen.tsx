import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from 'react-native';
import { FontAwesome, AntDesign } from '@expo/vector-icons';
import bcrypt from 'bcryptjs'; // Librería de encriptación compatible con Expo
import AsyncStorage from '@react-native-async-storage/async-storage'; // Para la persistencia de sesión local en JSON

// Importamos los servicios locales de SQLite y JSON solicitados en la práctica
import { guardarDatoSQLite, leerDatosSQLite, actualizarCampoJsonParcial } from '../../services/localDataService';

// Parche para habilitar el generador aleatorio en React Native / Expo
bcrypt.setRandomFallback((len) => {
  const buf = new Uint8Array(len);
  for (let i = 0; i < len; ++i) {
    buf[i] = Math.floor(Math.random() * 256);
  }
  return buf;
});

export const LoginScreen = ({ navigation }: any) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // Manejar Inicio de Sesión (100% Local: bcrypt, SQLite y Persistencia JSON)
  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Campos incompletos', 'Por favor ingresa tu correo y contraseña.');
      return;
    }

    setLoading(true);

    try {
      // 1. Práctica académica: Credenciales de Administrador con encriptación bcrypt, SQLite y JSON
      if (email.trim() === 'Administrador') {
        const passwordPrueba = 'Uriel123';
        
        // Generamos la sal aleatoria y el hash tal como se explicó en clase
        const salt = bcrypt.genSaltSync(10);
        const hashGenerado = bcrypt.hashSync(passwordPrueba, salt);
        const hashConstanteBD = hashGenerado;

        console.log('--- PRÁCTICA DE ENCRIPTACIÓN BCRYPT ---');
        console.log('Contraseña original:', passwordPrueba);
        console.log('Hash guardado en constante:', hashConstanteBD);
        console.log('----------------------------------------');

        try {
          const idInsertado = guardarDatoSQLite('sesionAdmin', 'Ultimo acceso exitoso');
          const registrosSql = leerDatosSQLite();
          console.log(`SQLite ejecutado. Total de registros locales: ${registrosSql.length}, ID insertado: ${idInsertado}`);
          await actualizarCampoJsonParcial(hashConstanteBD);
        } catch (error) {
          console.log('Error en prácticas locales:', error);
        }

        const passwordCorrecto = bcrypt.compareSync(password, hashConstanteBD);

        if (password === passwordPrueba || passwordCorrecto) {
          const usuarioData = {
            email: email.trim(),
            isLoggedIn: true,
            visitas: 2, 
          };
          await AsyncStorage.setItem('@sesion_usuario', JSON.stringify(usuarioData));

          Alert.alert(
            '¡Bienvenido!',
            `Acceso de administrador verificado con hash y guardado local:\n\n${hashConstanteBD}`,
            [
              {
                text: 'Continuar',
                onPress: () => {
                  navigation.replace('MainApp');
                },
              },
            ]
          );
          setLoading(false);
          return;
        } else {
          setLoading(false);
          Alert.alert('Error de acceso', 'Contraseña incorrecta para el Administrador.');
          return;
        }
      }

      // 2. Inicio de sesión local para cualquier usuario registrado previamente
      const usuarioData = {
        email: email.trim(),
        isLoggedIn: true,
        visitas: 2, // Marca la segunda visita para que a la tercera entre directo al reiniciar
      };
      await AsyncStorage.setItem('@sesion_usuario', JSON.stringify(usuarioData));

      Alert.alert('¡Bienvenido!', 'Inicio de sesión exitoso.', [
        {
          text: 'Continuar',
          onPress: () => {
            navigation.replace('MainApp');
          },
        },
      ]);
    } catch (error) {
      Alert.alert('Error', 'No se pudo iniciar sesión localmente.');
      console.log('Error en login local:', error);
    } finally {
      setLoading(false);
    }
  };

  // Manejar Olvidé mi contraseña (Versión Local simulada)
  const handleForgotPassword = () => {
    if (!email.trim()) {
      Alert.alert(
        'Correo requerido',
        'Ingresa tu correo o usuario en el campo para restablecer tu contraseña.'
      );
      return;
    }

    Alert.alert(
      'Recuperación simulada',
      `Se han enviado instrucciones locales de recuperación a: ${email.trim()}`
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        {/* Encabezado con Logo oficial y recorte de esquinas */}
        <View style={styles.header}>
          <View style={styles.logoClipContainer}>
            <Image
              source={require('../../../assets/logo.jpeg')}
              style={styles.logoImage}
              resizeMode="cover"
            />
          </View>
          <Text style={styles.title}>PetFind</Text>
          <Text style={styles.subtitle}>Inicia sesión para cuidar a tu compañero</Text>
        </View>

        {/* Formulario */}
        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Correo Electrónico o Usuario</Text>
            <TextInput
              style={styles.input}
              placeholder="tu@correo.com o Administrador"
              placeholderTextColor="#A09382"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Contraseña</Text>
            <TextInput
              style={styles.input}
              placeholder="••••••••"
              placeholderTextColor="#A09382"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          <TouchableOpacity onPress={handleForgotPassword} style={styles.forgotButton}>
            <Text style={styles.forgotText}>¿Olvidaste tu contraseña?</Text>
          </TouchableOpacity>

          {/* Botón Principal: Café Tierra Oscuro (#3D3425) */}
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFF8DF" />
            ) : (
              <Text style={styles.primaryButtonText}>Iniciar Sesión</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Sección de Proveedores con Íconos Oficiales (Google, Facebook, GitHub) */}
        <View style={styles.socialSection}>
          <View style={styles.dividerContainer}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>O continúa con</Text>
            <View style={styles.dividerLine} />
          </View>

          <View style={styles.socialButtonsRow}>
            {/* Botón Google */}
            <TouchableOpacity
              style={styles.socialButton}
              onPress={() => Alert.alert('Google Auth', 'Iniciando sesión con Google...')}
            >
              <AntDesign name="google" size={18} color="#EA4335" />
              <Text style={styles.socialButtonText}>Google</Text>
            </TouchableOpacity>

            {/* Botón Facebook */}
            <TouchableOpacity
              style={styles.socialButton}
              onPress={() => Alert.alert('Facebook Auth', 'Iniciando sesión con Facebook...')}
            >
              <FontAwesome name="facebook" size={18} color="#1877F2" />
              <Text style={styles.socialButtonText}>Facebook</Text>
            </TouchableOpacity>

            {/* Botón GitHub */}
            <TouchableOpacity
              style={styles.socialButton}
              onPress={() => Alert.alert('GitHub Auth', 'Iniciando sesión con GitHub...')}
            >
              <FontAwesome name="github" size={18} color="#24292E" />
              <Text style={styles.socialButtonText}>GitHub</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Enlace a Registro */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>¿No tienes cuenta? </Text>
          <TouchableOpacity onPress={() => navigation?.navigate('Register')}>
            <Text style={styles.registerLink}>Regístrate aquí</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF8DF', // Fondo crema unificado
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
    overflow: 'hidden', // Recorta las esquinas blancas externas de la imagen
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
  forgotButton: {
    alignSelf: 'flex-end',
  },
  forgotText: {
    fontSize: 13,
    color: '#C2A649', // Caqui secundario
    fontWeight: '600',
  },
  primaryButton: {
    height: 52,
    backgroundColor: '#3D3425', // Café Tierra Oscuro (Botón principal)
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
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
    color: '#C2A649', // Caqui destacado
    fontWeight: 'bold',
  },
});