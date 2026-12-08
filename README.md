# PetFind

> **Proyecto Universitario — Desarrollo de Aplicaciones Móviles**  
> **Desarrollador:** Uriel (`Urielsitoo`)  
> **Repositorio Oficial:** [https://github.com/Urielsitoo/PetFind](https://github.com/Urielsitoo/PetFind)  
> **Descarga Directa (Lanzamiento Multiplataforma):**  
> - Android APK: [https://github.com/Urielsitoo/PetFind/releases/latest/download/PetFind.apk](https://github.com/Urielsitoo/PetFind/releases/latest/download/PetFind.apk)  
> - iOS IPA: [https://github.com/Urielsitoo/PetFind/releases/latest/download/PetFind.ipa](https://github.com/Urielsitoo/PetFind/releases/latest/download/PetFind.ipa)

---

## Marketing de la Aplicación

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

### Flujo de navegación y arquitectura general

```text
[ SplashScreen ]
       |
       v
[ Autenticación ] ---> LoginScreen (Correo / Google / Facebook / GitHub + Términos)
       |               RegisterScreen / ForgotPasswordScreen
       v
[ MainApp (Navegador de 5 Pestañas) ]
   ├── 1. Inicio (HomeScreen)       -> Feed, Historias manuales, Ubicación en mapa, Reportes
   ├── 2. Mapa (MapScreen)          -> OpenStreetMap/Leaflet (OsmMapView), Radio 200 m, Extravíos
   ├── 3. Adopción                  -> Catálogo filtrable en tiempo real y contacto WhatsApp
   ├── 4. Mi Compañero              -> Registro de mascotas, Carnet de vacunas, Recordatorios
   └── 5. Perfil (ProfileScreen)    -> Publicaciones, Mascotas (con privacidad), Edición y QR
```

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

PetFind utiliza **Cloud Firestore** como base de datos NoSQL documental en tiempo real, complementada con **Firebase Authentication**. A continuación se detalla el esquema de las colecciones utilizadas:

### 1. Colección `users`
Almacena la información de perfil de cada usuario registrado.
- Document ID: `uid` (proporcionado por Firebase Auth).
- Campos:
  - `uid`: string (ID único del usuario)
  - `fullName`: string (nombre completo)
  - `username`: string (nombre de usuario único)
  - `email`: string (correo electrónico)
  - `bio`: string (descripción biográfica)
  - `location`: string (ubicación opcional)
  - `avatarUri`: string | null (URL de la imagen de perfil)
  - `followersCount`: number (contador de seguidores)
  - `petsCount`: number (contador de mascotas registradas)
  - `isPetsPrivate`: boolean (indica si oculta sus mascotas en el perfil)
  - `termsAccepted`: boolean (aceptación de términos y condiciones)
  - `createdAt`: serverTimestamp (fecha de creación)

### 2. Colección `posts`
Contiene las publicaciones del feed de la comunidad.
- Document ID: generado automáticamente por Firestore.
- Campos:
  - `uid`: string (ID del autor)
  - `authorName`: string (nombre del autor)
  - `authorAvatar`: string | null (foto del autor)
  - `content`: string (texto de la publicación)
  - `imageUri`: string | null (URL de la imagen adjunta)
  - `location`: object | null (`{ latitude: number, longitude: number, address: string }`)
  - `createdAt`: serverTimestamp (fecha de publicación)

### 3. Colección `reports` (Historias)
Historias de duración corta creadas por usuarios.
- Document ID: generado automáticamente por Firestore.
- Campos:
  - `uid`: string (ID del creador)
  - `authorName`: string
  - `authorAvatar`: string | null
  - `content`: string (texto de la historia)
  - `createdAt`: serverTimestamp

### 4. Colección `lost_pets`
Reportes geolocalizados de mascotas extraviadas que se visualizan en el mapa interactivo.
- Document ID: generado automáticamente por Firestore.
- Campos:
  - `uid`: string (ID de quien reporta)
  - `reporterName`: string
  - `petName`: string (nombre de la mascota)
  - `species`: string ('Perro' | 'Gato')
  - `description`: string (señas particulares, collar, etc.)
  - `imageUri`: string (fotografía de la mascota)
  - `latitude`: number (coordenada de pérdida)
  - `longitude`: number (coordenada de pérdida)
  - `contactPhone`: string (teléfono de contacto WhatsApp)
  - `status`: string ('Perdido' | 'Encontrado')
  - `createdAt`: serverTimestamp

### 5. Colección `adoptions`
Catálogo de mascotas en busca de un hogar responsable.
- Document ID: generado automáticamente por Firestore.
- Campos:
  - `ownerId`: string (ID del usuario que publica)
  - `ownerName`: string
  - `petName`: string
  - `species`: string ('Perro' | 'Gato')
  - `breed`: string (raza)
  - `age`: string
  - `gender`: string ('Macho' | 'Hembra')
  - `description`: string
  - `contactPhone`: string (número de WhatsApp)
  - `imageUri`: string
  - `category`: string ('Cachorros' | 'Adultos' | 'Urgentes')
  - `createdAt`: serverTimestamp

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

Sigue estos pasos para levantar el entorno local en cualquier equipo:

1. **Clonar el repositorio:**
   ```bash
   git clone [https://github.com/Urielsitoo/PetFind.git](https://github.com/Urielsitoo/PetFind.git)
   cd PetFind
   ```

2. **Instalar dependencias con compatibilidad estricta:**
   Debido a que React Native 0.88 utiliza React 19, instala usando:
   ```bash
   npm install --legacy-peer-deps
   ```

3. **Configurar las credenciales de Firebase:**
   Crea o edita el archivo `src/config/firebase.ts` asegurando que exporte el objeto de configuración correspondiente a tu proyecto en la consola de Firebase:
   ```typescript
   import { initializeApp } from 'firebase/app';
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

   const app = initializeApp(firebaseConfig);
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
| **`v1.0.x`** | `main` | Integración multiplataforma (.apk + .ipa), Firebase Firestore, mapas OpenStreetMap, marketing visual, CI/CD automatizado y documentación final. |
| **`v0.9.0-beta`** | `feature/adopcion` | Flujo de autenticación con Firebase, carnet de vacunación en *Mi Compañero* y navegación base de 5 pestañas. |
| **`v0.2.0-beta`** | `feature/adopcion` | Diseño inicial de `CompanionScreen` y configuración de pestañas inferiores. |
| **`v0.1.0-alpha`** | `main` | Inicialización del repositorio, estructura base de Expo y definición de paleta de colores. |

---

[![No lo dudes, mantén a tus mascotas protegidas - Descarga PetFind](./assets/banner-final.jpg)](https://github.com/Urielsitoo/PetFind/releases/latest)