# PetFind

> **Proyecto Universitario — Desarrollo de Aplicaciones Móviles**  
> **Desarrollador:** Uriel (`Urielsitoo`)  
> **Repositorio Oficial:** [https://github.com/Urielsitoo/PetFind](https://github.com/Urielsitoo/PetFind)  
> **Descarga Directa (Lanzamiento Multiplataforma):**  
> - Android APK: [https://github.com/Urielsitoo/PetFind/releases/latest/download/PetFind.apk](https://github.com/Urielsitoo/PetFind/releases/latest/download/PetFind.apk)  
> - iOS IPA: [https://github.com/Urielsitoo/PetFind/releases/latest/download/PetFind.ipa](https://github.com/Urielsitoo/PetFind/releases/latest/download/PetFind.ipa)

---

![PetFind - La comunidad que une, protege y cuida a cada mascota](./assets/banner-marketing.jpg)

### Descarga la Aplicación
Haz clic en el binario correspondiente a tu dispositivo:
- [**Descargar para Android (.APK)**](https://github.com/Urielsitoo/PetFind/releases/latest/download/PetFind.apk)
- [**Descargar para iOS (.IPA)**](https://github.com/Urielsitoo/PetFind/releases/latest/download/PetFind.ipa)

---

## Qué es

**PetFind** es una aplicación móvil multiplataforma orientada a la comunidad de dueños y rescatistas de mascotas, desarrollada con **React Native**, **Expo**, **TypeScript** y **Firebase**.

La plataforma integra en una sola aplicación cinco funciones clave: una red social comunitaria con publicaciones e historias, un mapa interactivo en tiempo real para reportar mascotas extraviadas, un centro de adopción responsable, un expediente digital de salud (vacunas y recordatorios) y un perfil de usuario con control de privacidad y autenticación social.

---

## Por qué

Actualmente, el cuidado y rescate de mascotas enfrenta tres problemas recurrentes:

1. **Información dispersa ante extravíos:** Cuando una mascota se pierde, los avisos suelen publicarse en grupos genéricos de redes sociales sin ubicación geográfica exacta, sin radio de búsqueda y sin actualización de estado cuando el animal ya fue encontrado.
2. **Adopciones poco centralizadas:** Quienes buscan adoptar o dar en adopción no cuentan con un catálogo ordenado por categoría y con contacto directo inmediato.
3. **Control médico informal:** Muchos dueños llevan el registro de vacunas, refuerzos y horarios de alimentación en carnets físicos o notas sueltas fáciles de extraviar.

PetFind surge para unificar estas necesidades en una herramienta móvil accesible, sincronizada en tiempo real con la nube y basada en **mapas gratuitos (OpenStreetMap)** para evitar costos por uso de APIs comerciales.

---

## Cómo funciona

La aplicación opera mediante una arquitectura reactiva sincronizada en tiempo real con **Cloud Firestore** y protegida por **Firebase Authentication**.

### Módulos principales

1. **Autenticación y Seguridad de Acceso:**
   - Inicio de sesión con correo electrónico y contraseña (con verificación obligatoria de correo antes de acceder).
   - Inicio de sesión social integrado con **Google**, **Facebook** y **GitHub** mediante OAuth (`expo-auth-session`), creando automáticamente el perfil del usuario en Firestore en su primer ingreso.
   - Aceptación obligatoria de Términos y Condiciones (`TermsModal`) y recuperación de contraseña (`ForgotPasswordScreen`).

2. **Inicio (Feed e Historias):**
   - Publicación de fotografías desde cámara o galería (`PhotoPickerField`, `CreatePostSheet`) con opción de adjuntar ubicación geográfica visible en un mapa individual (`PostLocationMapModal`).
   - Historias con navegación manual controlada por el usuario: toque derecho para avanzar, toque izquierdo para retroceder y gesto de deslizar hacia abajo para cerrar (`StoryModals`).
   - Validación de autoría (`uid`): únicamente el autor puede eliminar sus publicaciones o historias; el resto de los usuarios solo visualiza la opción de reportar contenido.

3. **Mapa de Mascotas Perdidas (`MapScreen` y `OsmMapView`):**
   - Implementación propia de mapa interactivo usando **OpenStreetMap + Leaflet** dentro de `react-native-webview`, eliminando la dependencia de API Keys de pago de Google Maps.
   - Geolocalización en tiempo real mediante `expo-location`, delimitación visual de un perímetro de búsqueda de **200 metros** centrado en el marcador y cálculo real de distancia hacia cada reporte.
   - Creación de reportes de mascotas extraviadas (`ReportLostPetSheet`) con fotografía, estado (*Perdido* / *Encontrado*) y contacto directo vía WhatsApp.
   - Control de permisos por creador: el menú de opciones (editar reporte, marcar como encontrado o eliminar) solo está disponible para el usuario que generó el reporte.

4. **Centro de Adopción:**
   - Catálogo conectado en tiempo real a Cloud Firestore con filtros rápidos (*Cachorros*, *Adultos*, *Urgentes* y *Favoritos*).
   - Vista detallada de cada mascota (`PetDetailSheet`), publicación de nuevos casos (`PublishAdoptionSheet`) y contacto directo por WhatsApp.
   - Validación de propietario (`ownerId`) para que solo quien publicó la mascota pueda retirarla del catálogo.

5. **Mi Compañero (Expediente Digital):**
   - Registro múltiple de perros y gatos (`PetRegistrationModal`) con catálogo de razas (`companionData.ts`) y validación numérica de edad.
   - Carnet de vacunación diferenciado por especie con cálculo de fechas de refuerzo e historial reutilizable de clínicas veterinarias.
   - Recordatorios de comida configurables (crear, editar, activar/desactivar y eliminar horarios).
   - Control de privacidad (*Ocultar mis mascotas*) sincronizado con Firestore.

6. **Perfil de Usuario (`ProfileScreen`):**
   - Visualización de datos del usuario, galería de publicaciones propias, código QR del perfil y listado de mascotas registradas (mostrando automáticamente un aviso de privacidad si el usuario activó el modo privado).
   - Edición de perfil y fotografía (`EditProfileSheet`, `ProfileExtrasModals`).

![Todo lo que tu mascota necesita en un solo lugar](./assets/banner-medio.jpg)

---

## Estructura de la Base de Datos (Cloud Firestore)

PetFind utiliza **Cloud Firestore** como base de datos NoSQL documental en tiempo real, complementada con **Firebase Authentication**.

> **Nota sobre creación de tablas:** Al ser una base de datos NoSQL, **no es necesario ejecutar scripts SQL ni crear tablas manualmente**. Las 5 colecciones se generan de forma automática en Firestore en cuanto se registra el primer usuario o se crea el primer documento desde la aplicación.

### 1. Colección `users`
Almacena la información de perfil de cada usuario registrado.
- **Document ID:** `uid` (proporcionado por Firebase Auth).
- **Campos:** `uid` (string), `fullName` (string), `username` (string), `email` (string), `bio` (string), `location` (string), `avatarUri` (string | null), `followersCount` (number), `petsCount` (number), `isPetsPrivate` (boolean), `termsAccepted` (boolean), `createdAt` (serverTimestamp).

### 2. Colección `posts`
Contiene las publicaciones del feed de la comunidad.
- **Document ID:** generado automáticamente por Firestore.
- **Campos:** `uid` (string), `authorName` (string), `authorAvatar` (string | null), `content` (string), `imageUri` (string | null), `location` (`{ latitude, longitude, address }` | null), `createdAt` (serverTimestamp).

### 3. Colección `reports` (Historias)
Historias de duración corta creadas por usuarios.
- **Document ID:** generado automáticamente por Firestore.
- **Campos:** `uid` (string), `authorName` (string), `authorAvatar` (string | null), `content` (string), `createdAt` (serverTimestamp).

### 4. Colección `lost_pets`
Reportes geolocalizados de mascotas extraviadas que se visualizan en el mapa interactivo.
- **Document ID:** generado automáticamente por Firestore.
- **Campos:** `uid` (string), `reporterName` (string), `petName` (string), `species` (`'Perro' | 'Gato'`), `description` (string), `imageUri` (string), `latitude` (number), `longitude` (number), `contactPhone` (string), `status` (`'Perdido' | 'Encontrado'`), `createdAt` (serverTimestamp).

### 5. Colección `adoptions`
Catálogo de mascotas en busca de un hogar responsable.
- **Document ID:** generado automáticamente por Firestore.
- **Campos:** `ownerId` (string), `ownerName` (string), `petName` (string), `species` (`'Perro' | 'Gato'`), `breed` (string), `age` (string), `gender` (`'Macho' | 'Hembra'`), `description` (string), `contactPhone` (string), `imageUri` (string), `category` (`'Cachorros' | 'Adultos' | 'Urgentes'`), `createdAt` (serverTimestamp).

---

## Prerequisitos

### Para instalar y utilizar la aplicación
- **Android:** Dispositivo con Android 8.0 (API 26) o superior, conexión a internet y permiso activado para instalar aplicaciones desde orígenes desconocidos.
- **iOS:** Dispositivo iPhone con la aplicación **Expo Go** instalada desde la App Store, o instalación mediante Sideloading/AltStore para el archivo `.ipa`.

### Para desarrollar y compilar localmente
- **Node.js** `v20.x` o `v22.x` (LTS) y **npm**.
- **Git** instalado y configurado.
- **Expo CLI** (se invoca directamente con `npx expo`).
- **Dispositivo físico con Expo Go** o emulador de Android/iOS.
- **Java JDK 17** y **Android Studio** (para compilar Android).
- **macOS con Xcode 15+** y **Cocoapods** (para compilar iOS).

---

## Stack tecnológico

| Capa | Tecnología / Librería | Versión / Detalle | Propósito |
| :--- | :--- | :--- | :--- |
| **Framework móvil** | React Native + Expo SDK | `0.88.0` / `~58.0.0` | Desarrollo móvil multiplataforma |
| **Lenguaje y UI** | React + TypeScript | `19.3.0` / `~6.0.3` | Tipado estático e interfaces reactivas |
| **Navegación** | React Navigation | `@react-navigation/native` `7.4.1`, `bottom-tabs` `7.19.1` | Flujo de pantallas y barra inferior de 5 pestañas |
| **Backend y Base de Datos** | Firebase | `12.19.0` | Firebase Authentication y Cloud Firestore en tiempo real |
| **Autenticación OAuth** | Expo Auth Session & Web Browser | `~58.0.20` / `~58.1.0` | Inicios de sesión con Google, Facebook y GitHub |
| **Mapas y GPS** | OpenStreetMap + Leaflet (`react-native-webview`) + `expo-location` | `14.0.1` / `~58.0.22` | Mapas interactivos gratuitos, perímetro de 200 m y cálculo de distancia |
| **Cámara y Multimedia** | `expo-camera`, `expo-image-picker`, `expo-media-library` | `~58.0.x` | Captura de fotos con cámara trasera y selección de galería |
| **Almacenamiento local** | `@react-native-async-storage/async-storage` | `2.2.0` | Persistencia ligera en el dispositivo |
| **CI/CD** | GitHub Actions + Gradle + Xcodebuild | `.github/workflows/release.yml` | Compilación automática de APK e IPA y publicación en Releases |
| **Identidad Visual** | Paleta personalizada (`src/theme`) | `#FFF8DF`, `#3D3425`, `#C2A649`, `#E8DFCE` | Coherencia estética en todas las pantallas |

---

## Cómo desarrollar

Sigue estos pasos en orden para levantar el entorno local sin errores:

1. **Clonar el repositorio:**
   ```bash
   git clone [https://github.com/Urielsitoo/PetFind.git](https://github.com/Urielsitoo/PetFind.git)
   cd PetFind
   ```

2. **Instalar dependencias:**
   Debido a que React Native 0.88 utiliza React 19, instala con `--legacy-peer-deps`:
   ```bash
   npm install --legacy-peer-deps
   ```

3. **Configuración de Firebase y Base de Datos:**
   - **No requiere archivo `.env` adicional ni scripts SQL.** El proyecto ya incluye `src/config/firebase.ts` configurado para pruebas inmediatas.
   - **Si deseas conectar tu propia instancia de Firebase**, sigue estos pasos en [Firebase Console](https://console.firebase.google.com/):
     1. Crea un proyecto nuevo y registra una aplicación **Web** para obtener tu objeto `firebaseConfig`.
     2. En el menú **Build > Authentication > Sign-in method**, habilita **Correo electrónico/Contraseña** (y opcionalmente Google, Facebook o GitHub si vas a probar OAuth social con tus propias credenciales).
     3. En **Build > Firestore Database**, haz clic en **Crear base de datos** en modo de prueba (o configura reglas que permitan lectura/escritura a usuarios autenticados: `allow read, write: if request.auth != null;`). No necesitas crear colecciones manualmente; la app creará `users`, `posts`, `reports`, `lost_pets` y `adoptions` al primer uso.
     4. Abre `src/config/firebase.ts` y reemplaza los valores de `firebaseConfig`:

   ```typescript
   import { initializeApp, getApps, getApp } from 'firebase/app';
   import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
   import { getFirestore } from 'firebase/firestore';
   import AsyncStorage from '@react-native-async-storage/async-storage';

   const firebaseConfig = {
     apiKey: "TU_API_KEY",
     authDomain: "tu-proyecto.firebaseapp.com",
     projectId: "tu-proyecto",
     storageBucket: "tu-proyecto.appspot.com",
     messagingSenderId: "TU_SENDER_ID",
     appId: "TU_APP_ID"
   };

   const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
   const auth = initializeAuth(app, {
     persistence: getReactNativePersistence(AsyncStorage),
   });
   const db = getFirestore(app);

   export { app, auth, db };
   ```

4. **Arrancar el servidor de Expo:**
   ```bash
   npx expo start -c
   ```
   - Escanea el código QR con **Expo Go** en tu dispositivo físico Android o iOS.
   - Presiona `a` para abrir en emulador Android o `i` para emulador iOS.

---

## Cómo compilarla

Sigue estos procedimientos para generar los binarios nativos de forma local:

### Para compilar Android (`PetFind.apk`)

1. Asegúrate de tener instalado Java JDK 17 y que `ANDROID_HOME` esté configurado en tus variables de entorno.
2. Genera los archivos nativos de Android:
   ```bash
   npx expo prebuild --platform android --clean
   ```
3. Accede a la carpeta generada y compila con Gradle:
   ```bash
   cd android
   ./gradlew assembleRelease
   ```
4. El archivo ejecutable quedará generado en:  
   `android/app/build/outputs/apk/release/app-release.apk`

### Para compilar iOS (`PetFind.ipa`)

*(Requiere macOS con Xcode instalado)*

1. Genera los archivos nativos de iOS y descarga las pods:
   ```bash
   npx expo prebuild --platform ios --clean
   ```
2. Accede al directorio `ios` y ejecuta la compilación sin firma:
   ```bash
   cd ios
   xcodebuild \
     -workspace PetFind.xcworkspace \
     -scheme PetFind \
     -configuration Release \
     -sdk iphoneos \
     -destination "generic/platform=iOS" \
     -derivedDataPath build \
     CODE_SIGNING_ALLOWED=NO \
     CODE_SIGNING_REQUIRED=NO \
     CODE_SIGN_IDENTITY="" \
     PROVISIONING_PROFILE="" \
     clean build
   ```
3. Empaqueta el ejecutable en formato `.ipa`:
   ```bash
   mkdir -p Payload
   cp -R build/Build/Products/Release-iphoneos/PetFind.app Payload/
   zip -r -y PetFind.ipa Payload
   ```

---

## Cómo instalar

### Android (APK)
1. Accede al enlace de lanzamientos: [Releases](https://github.com/Urielsitoo/PetFind/releases/latest)
2. Descarga **`PetFind.apk`** en la sección **Assets**.
3. Ejecuta el archivo en tu dispositivo Android y confirma la instalación.

### iOS (IPA)
1. Descarga **`PetFind.ipa`** desde [Releases](https://github.com/Urielsitoo/PetFind/releases/latest).
2. Instala en tu iPhone mediante herramientas de firma local como AltStore, Sideloadly o Xcode.

---

## Estrategia de ramas, commits y bitácora

- **`main`:** Rama principal de producción. Cada push compila y publica automáticamente `.apk` y `.ipa`.
- **`release/v1.0.0` y `feature/*`:** Ramas de desarrollo por módulos.
- **Convención de commits:** Prefijos semánticos (`feat:`, `fix:`, `chore:`, `docs:`).

| Versión | Rama | Resumen de cambios |
| :--- | :--- | :--- |
| **`v1.0.2`** | `main` | Separación del ícono móvil sin texto (`assets/app-icon.png`), recursos PNG en raíz para UPRR App Store, compilación multiplataforma (`.apk` + `.ipa`) y documentación final. |
| **`v1.0.1`** | `main` | Integración de Firebase Firestore, mapas OpenStreetMap, marketing visual y CI/CD automatizado. |
| **`v0.9.0-beta`** | `feature/adopcion` | Flujo de autenticación con Firebase, carnet de vacunación en *Mi Compañero* y navegación base de 5 pestañas. |
| **`v0.2.0-beta`** | `feature/adopcion` | Diseño inicial de `CompanionScreen` y configuración de pestañas inferiores. |
| **`v0.1.0-alpha`** | `main` | Inicialización del repositorio, estructura base de Expo y definición de paleta de colores. |

---

## Arquitectura General del Sistema

El siguiente diagrama resume el flujo completo de **PetFind**, desde el acceso del usuario y los cinco módulos de navegación hasta los servicios nativos, el backend en Firebase y la canalización de compilación CI/CD:

```mermaid
flowchart TB
    User([Usuario Android / iOS]) --> Splash[SplashScreen<br/>assets/logo.jpeg]
    Splash --> AuthGate{¿Sesión Activa?}

    AuthGate -- No --> AuthFlow[Autenticación]
    subgraph AuthMod[Módulo de Acceso]
        AuthFlow --> Login[LoginScreen<br/>Correo / Google / Facebook / GitHub]
        AuthFlow --> Register[RegisterScreen + TermsModal]
        AuthFlow --> Forgot[ForgotPasswordScreen]
    end

    AuthFlow --> FAuth[(Firebase Authentication)]
    AuthGate -- Sí --> MainTabs[MainApp — Navegador de 5 Pestañas]

    subgraph UI[Módulos Principales]
        MainTabs --> T1[1. Inicio<br/>Feed, Historias y Reportes]
        MainTabs --> T2[2. Mapa<br/>Extravíos y Perímetro 200 m]
        MainTabs --> T3[3. Adopción<br/>Catálogo y Filtros]
        MainTabs --> T4[4. Mi Compañero<br/>Mascotas, Vacunas y Horarios]
        MainTabs --> T5[5. Perfil<br/>Galería, QR y Privacidad]
    end

    subgraph Device[Servicios Nativos y Externos]
        T1 & T2 & T3 & T5 --> Media[expo-camera / image-picker]
        T1 & T2 --> Maps[OpenStreetMap + Leaflet<br/>WebView + expo-location]
        T2 & T3 --> WA[WhatsApp Deep Linking]
        T4 & FAuth --> Local[AsyncStorage Local]
    end

    subgraph Cloud[Backend — Cloud Firestore]
        T5 & AuthFlow --> C1[(users)]
        T1 --> C2[(posts)]
        T1 --> C3[(reports)]
        T2 --> C4[(lost_pets)]
        T3 --> C5[(adoptions)]
    end

    subgraph CICD[Distribución Automatizada]
        Repo[GitHub main] --> Actions[GitHub Actions<br/>release.yml]
        Actions --> APK[Android: PetFind.apk]
        Actions --> IPA[iOS: PetFind.ipa]
        APK & IPA --> Store[GitHub Releases / UPRR App Store]
    end
```

---

[![No lo dudes, mantén a tus mascotas protegidas - Descarga PetFind](./assets/banner-final.jpg)](https://github.com/Urielsitoo/PetFind/releases/latest)