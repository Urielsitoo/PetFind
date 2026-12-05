// src/navigation/AppNavigator.tsx
import React, { useState, useRef, useEffect } from 'react'; // hooks de estado, referencias y ciclos de vida
import {
  View,
  StyleSheet,
  PanResponder,
  Dimensions,
  Animated,
} from 'react-native'; // componentes base, gestos táctiles y animaciones nativas
import {
  createBottomTabNavigator,
  BottomTabBarProps,
} from '@react-navigation/bottom-tabs'; // navegador de pestañas inferiores
import { NavigationContainer, useIsFocused } from '@react-navigation/native'; // contenedor raíz y detector de pestaña activa
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context'; // protege márgenes en pantallas con notch o barra inferior
import { Ionicons } from '@expo/vector-icons'; // iconos vectoriales para la isla flotante
import { onAuthStateChanged, signOut } from 'firebase/auth'; // escucha sesión activa y cierra sesión en Firebase
import { auth } from '../config/firebase'; // instancia de autenticación

// Pantallas de Autenticación
import { SplashScreen } from '../screens/SplashScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';

// Pantallas Principales de PetFind
import { HomeScreen } from '../screens/HomeScreen';
import MapScreen from '../screens/MapScreen';
import AdoptionScreen from '../screens/AdoptionScreen';
import { CompanionScreen } from '../screens/CompanionScreen';
import ProfileScreen from '../screens/ProfileScreen';

const Tab = createBottomTabNavigator();
const { width: SCREEN_WIDTH } = Dimensions.get('window'); // ancho total del dispositivo
const BAR_MARGIN = 20;
const BAR_WIDTH = SCREEN_WIDTH - BAR_MARGIN * 2; // ancho real de la isla flotante

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// Envuelve cada pantalla para darle una transición suave de desvanecimiento (fade) al cambiar de pestaña
function FadeTabWrapper({ children }: { children: React.ReactNode }) {
  const isFocused = useIsFocused(); // devuelve true cuando esta pestaña es la que está viendo el usuario
  const opacity = useRef(new Animated.Value(isFocused ? 1 : 0)).current; // opacidad animada (0 invisible, 1 visible)
  const translateY = useRef(new Animated.Value(isFocused ? 0 : 8)).current; // ligero deslizamiento vertical de 8px

  useEffect(() => {
    if (isFocused) {
      opacity.setValue(0.25); // inicia casi transparente para que el cambio nunca sea brusco
      translateY.setValue(6);
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 220, // duración suave estilo Facebook
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isFocused, opacity, translateY]);

  return (
    <Animated.View style={{ flex: 1, opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

// Devuelve el icono vectorial relleno si la pestaña está activa o de contorno si está inactiva
function getTabIcon(routeName: string, focused: boolean): IconName {
  switch (routeName) {
    case 'Inicio':
      return focused ? 'home' : 'home-outline';
    case 'Mapa':
      return focused ? 'location' : 'location-outline';
    case 'Adopciones':
      return focused ? 'paw' : 'paw-outline';
    case 'Mi Compañero':
      return focused ? 'id-card' : 'id-card-outline';
    case 'Perfil':
      return focused ? 'person' : 'person-outline';
    default:
      return focused ? 'ellipse' : 'ellipse-outline';
  }
}

// Isla flotante inferior con indicador animado y gesto de deslizar el dedo entre pestañas
function FloatingTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets(); // obtiene el espacio seguro inferior en iOS y Android
  const tabCount = state.routes.length;
  const tabWidth = BAR_WIDTH / tabCount; // divide el ancho de la barra equitativamente entre las 5 pestañas

  const indicatorX = useRef(new Animated.Value(state.index * tabWidth)).current; // posición X de la píldora activa
  const stateRef = useRef(state);
  const navRef = useRef(navigation);
  const lastIndexRef = useRef(state.index);

  stateRef.current = state;
  navRef.current = navigation;

  // Anima la píldora beige con efecto resorte (spring) cada vez que cambia el índice de pestaña
  useEffect(() => {
    lastIndexRef.current = state.index;
    Animated.spring(indicatorX, {
      toValue: state.index * tabWidth,
      useNativeDriver: true,
      damping: 18,
      stiffness: 180,
    }).start();
  }, [state.index, tabWidth, indicatorX]);

  // Calcula qué pestaña corresponde según la coordenada X donde el usuario toca o arrastra
  const navigateByTouchX = (pageX: number) => {
    const relativeX = pageX - BAR_MARGIN;
    const rawIndex = Math.floor(relativeX / tabWidth);
    const clampedIndex = Math.max(0, Math.min(tabCount - 1, rawIndex));

    if (clampedIndex !== lastIndexRef.current) {
      lastIndexRef.current = clampedIndex;
      const targetRoute = stateRef.current.routes[clampedIndex];
      if (targetRoute) {
        navRef.current.navigate(targetRoute.name);
      }
    }
  };

  // Permite tocar o deslizar el dedo sobre la isla flotante para cambiar de pantalla
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        navigateByTouchX(evt.nativeEvent.pageX);
      },
      onPanResponderMove: (evt) => {
        navigateByTouchX(evt.nativeEvent.pageX);
      },
    })
  ).current;

  return (
    <View
      style={[
        styles.islandWrapper,
        { bottom: Math.max(insets.bottom, 16) },
      ]}
      {...panResponder.panHandlers}
    >
      {/* Indicador deslizante detrás del icono activo */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.activePill,
          {
            width: tabWidth - 12,
            transform: [{ translateX: Animated.add(indicatorX, 6) }],
          },
        ]}
      />

      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const iconName = getTabIcon(route.name, focused);

        return (
          <View key={route.key} style={styles.tabItem} pointerEvents="none">
            <Ionicons
              name={iconName}
              size={24}
              color={focused ? '#3D3425' : '#8E8E93'}
            />
          </View>
        );
      })}
    </View>
  );
}

// Navegador principal con las 5 pestañas envueltas en FadeTabWrapper para transiciones fluidas
function MainTabNavigator({ onLogout }: { onLogout: () => void }) {
  return (
    <NavigationContainer>
      <Tab.Navigator
        tabBar={(props) => <FloatingTabBar {...props} />}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Tab.Screen name="Inicio">
          {(props) => (
            <FadeTabWrapper>
              <HomeScreen {...props} />
            </FadeTabWrapper>
          )}
        </Tab.Screen>

        <Tab.Screen name="Mapa">
          {() => (
            <FadeTabWrapper>
              <MapScreen />
            </FadeTabWrapper>
          )}
        </Tab.Screen>

        <Tab.Screen name="Adopciones">
          {() => (
            <FadeTabWrapper>
              <AdoptionScreen />
            </FadeTabWrapper>
          )}
        </Tab.Screen>

        <Tab.Screen name="Mi Compañero">
          {() => (
            <FadeTabWrapper>
              <CompanionScreen />
            </FadeTabWrapper>
          )}
        </Tab.Screen>

        <Tab.Screen name="Perfil">
          {(props) => (
            <FadeTabWrapper>
              <ProfileScreen {...props} onLogout={onLogout} />
            </FadeTabWrapper>
          )}
        </Tab.Screen>
      </Tab.Navigator>
    </NavigationContainer>
  );
}

export default function AppNavigator() {
  const [currentScreen, setCurrentScreen] = useState<
    'splash' | 'login' | 'register' | 'forgot' | 'main'
  >('splash'); // controla el flujo de pantallas antes de entrar a la app

  // Detecta si ya hay una sesión activa y verificada en Firebase para no pedir login cada vez
  const [hasActiveSession, setHasActiveSession] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user && (user.emailVerified || user.providerData[0]?.providerId !== 'password')) {
        setHasActiveSession(true);
      } else {
        setHasActiveSession(false);
      }
      setAuthChecked(true);
    });
    return unsubscribe;
  }, []);

  const navigationMock = {
    replace: (screenName: string) => {
      if (screenName === 'Login') {
        if (!authChecked) {
          setCurrentScreen('login');
          return;
        }
        // Si SplashScreen termina y ya hay sesión verificada, entra directo a MainApp
        setCurrentScreen(hasActiveSession ? 'main' : 'login');
      } else if (screenName === 'MainApp') {
        setCurrentScreen('main');
      }
    },
    navigate: (screenName: string) => {
      if (screenName === 'Register') setCurrentScreen('register');
      else if (screenName === 'ForgotPassword') setCurrentScreen('forgot');
      else if (screenName === 'Login') setCurrentScreen('login');
      else if (screenName === 'MainApp') setCurrentScreen('main');
    },
    goBack: () => setCurrentScreen('login'),
  };

  // Cierra la sesión real en Firebase y regresa al LoginScreen
  const handleLogout = async () => {
    await signOut(auth).catch(() => {});
    setHasActiveSession(false);
    setCurrentScreen('login');
  };

  return (
    <SafeAreaProvider>
      {currentScreen === 'splash' && <SplashScreen navigation={navigationMock} />}
      {currentScreen === 'login' && <LoginScreen navigation={navigationMock} />}
      {currentScreen === 'register' && <RegisterScreen navigation={navigationMock} />}
      {currentScreen === 'forgot' && <ForgotPasswordScreen navigation={navigationMock} />}
      {currentScreen === 'main' && <MainTabNavigator onLogout={handleLogout} />}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  islandWrapper: {
    position: 'absolute',
    left: BAR_MARGIN,
    right: BAR_MARGIN,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EFECE6',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 10,
  },
  activePill: {
    position: 'absolute',
    height: 46,
    borderRadius: 23,
    backgroundColor: '#F5EFE0',
  },
  tabItem: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
});