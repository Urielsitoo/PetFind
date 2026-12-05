# PetFind

> **Proyecto Universitario — Desarrollo de Aplicaciones Móviles**  
> **Desarrollador:** Uriel (`Urielsitoo`)  
> **Repositorio Oficial:** [https://github.com/Urielsitoo/PetFind](https://github.com/Urielsitoo/PetFind)  
> **Última versión compilada (Android APK):** [https://github.com/Urielsitoo/PetFind/releases/latest](https://github.com/Urielsitoo/PetFind/releases/latest)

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

---

## Prerequisitos

### Para instalar y utilizar la aplicación
- **Android:** Dispositivo con Android 8.0 (API 26) o superior, conexión a internet y permiso activado para instalar aplicaciones desde orígenes desconocidos.
- **iOS:** Dispositivo iPhone con la aplicación **Expo Go** instalada desde la App Store y conexión a internet.

### Para desarrollar y compilar localmente
- **Node.js** `v20` o `v22` (LTS) y **npm**.
- **Git** instalado y configurado.
- **Expo CLI** (se invoca directamente con `npx expo`).
- **Dispositivo físico con Expo Go** o emulador de Android/iOS.
- **Java JDK 17** y **Android Studio** *(opcionales: solo necesarios si se desea compilar el archivo `.apk` de forma local en lugar de utilizar el pipeline automático de GitHub Actions)*.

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
| **CI/CD** | GitHub Actions + Gradle | `.github/workflows/release.yml` | Compilación automática de APK y publicación en Releases |
| **Identidad Visual** | Paleta personalizada (`src/theme`) | `#FFF8DF`, `#3D3425`, `#C2A649`, `#E8DFCE` | Coherencia estética en todas las pantallas |

---

## Cómo desarrollar

### 1. Clonar el repositorio e instalar dependencias
```bash
git clone [https://github.com/Urielsitoo/PetFind.git](https://github.com/Urielsitoo/PetFind.git)
cd PetFind
npm install
```

### 2. Verificar configuración de Firebase
Asegúrate de que el archivo `src/config/firebase.ts` contenga las credenciales activas de tu proyecto en Firebase (Authentication y Cloud Firestore).

### 3. Iniciar el entorno de desarrollo
```bash
npx expo start -c
```
- Escanea el código QR desde **Expo Go** en Android o desde la cámara nativa en iOS.
- Presiona `a` en la terminal para abrir en un emulador de Android configurado.
- También puedes utilizar los scripts definidos en `package.json`: `npm run start`, `npm run android`, `npm run ios` o `npm run web`.

### Estructura del proyecto

```text
PetFind/
├── .github/
│   └── workflows/
│       └── release.yml                     # Workflow de CI/CD para compilar y publicar el APK
├── assets/                                 # Logo e iconos de la aplicación
├── src/
│   ├── components/
│   │   ├── adoption/                       # AdoptionPetCard, PetDetailSheet, PublishAdoptionSheet
│   │   ├── companion/                      # PetRegistrationModal, companionData
│   │   ├── home/                           # PostCard, CreatePostSheet, StoryModals,
│   │   │                                   # PostLocationMapModal, NotificationsModal, UserProfileModal
│   │   ├── map/                            # LostPetCard, ReportLostPetSheet
│   │   ├── profile/                        # EditProfileSheet, ProfileExtrasModals
│   │   └── shared/                         # OsmMapView, BottomSheet, PhotoPickerField
│   ├── config/
│   │   └── firebase.ts                     # Inicialización de Firebase Auth y Cloud Firestore
│   ├── navigation/                         # Configuración de navegación principal y tabs
│   ├── screens/
│   │   ├── auth/                           # LoginScreen, RegisterScreen, ForgotPasswordScreen, TermsModal
│   │   ├── SplashScreen.tsx                # Pantalla inicial
│   │   ├── HomeScreen.tsx                  # Módulo Inicio (Feed e Historias)
│   │   ├── MapScreen.tsx                   # Módulo Mapa de Mascotas Perdidas
│   │   └── ProfileScreen.tsx               # Módulo Perfil y Privacidad
│   └── services/
│       └── notificationService.ts          # Gestión de notificaciones
├── App.tsx                                 # Punto de entrada de la aplicación
├── app.json                                # Configuración de Expo, esquema OAuth y paquete Android/iOS
├── eas.json                                # Perfiles de compilación EAS
├── package.json                            # Dependencias y scripts
└── tsconfig.json                           # Configuración de TypeScript
```

### Integración Continua (GitHub Actions)

Cada `push` realizado a la rama `main` ejecuta automáticamente el flujo definido en `.github/workflows/release.yml`:

```text
[ git push origin main ]
          |
          v
[ GitHub Actions (ubuntu-latest) ]
   1. Checkout del repositorio
   2. Instalación de Node.js 22 y Java JDK 17
   3. Instalación de dependencias (npm install)
   4. Generación nativa Android (npx expo prebuild --platform android --clean)
   5. Compilación de binario (./gradlew assembleRelease)
   6. Publicación automática de PetFind.apk en GitHub Releases (latest)
```

---

## Cómo instalar

### Android (descarga directa del APK — recomendado)

No es necesario compilar el proyecto ni instalar herramientas de desarrollo. El archivo instalable se genera y actualiza automáticamente en cada versión publicada en `main`:

1. Ingresa al enlace del lanzamiento más reciente:  
   [https://github.com/Urielsitoo/PetFind/releases/latest](https://github.com/Urielsitoo/PetFind/releases/latest)
2. Dentro de la sección **Assets**, descarga el archivo **`PetFind.apk`**.
3. Abre el archivo descargado desde el administrador de archivos o notificaciones de tu teléfono Android.
4. Si Android lo solicita, habilita la opción **Instalar aplicaciones desconocidas** y confirma la instalación.

### iOS

Apple exige una cuenta comercial activa de **Apple Developer** con certificados de firma y perfiles de aprovisionamiento privados para generar y distribuir archivos `.ipa` instalables en dispositivos físicos fuera de la App Store. Por este motivo, el flujo automatizado genera únicamente el archivo `.apk` de Android.

Para ejecutar la aplicación en un iPhone:
1. Descarga **Expo Go** desde la App Store.
2. Sigue los pasos de la sección **Cómo desarrollar** (`npx expo start -c`) y escanea el código QR con la cámara del dispositivo iOS.

---

## Estrategia de ramas, commits y bitácora

- **`main`:** Rama principal de producción. Cada cambio integrado en esta rama dispara la compilación y publicación automática de una nueva versión en Releases.
- **`release/v1.0.0` y `feature/*`:** Ramas utilizadas para desarrollar y validar módulos por separado antes de integrarlos a `main`.
- **Convención de commits:** Prefijos semánticos (`feat:`, `fix:`, `chore:`, `docs:`) acompañados de una descripción concreta de los cambios.

| Versión | Rama | Resumen de cambios |
| :--- | :--- | :--- |
| **`v1.0.x`** | `main` | Integración de mapas OpenStreetMap (`OsmMapView`), navegación manual de historias, permisos individuales por usuario (`uid`/`ownerId`), autenticación social, encabezado informativo en Login, CI/CD con GitHub Actions y documentación final. |
| **`v0.9.0-beta`** | `feature/adopcion` | Flujo de autenticación con Firebase, carnet de vacunación en *Mi Compañero* y navegación base de 5 pestañas. |
| **`v0.2.0-beta`** | `feature/adopcion` | Diseño inicial de `CompanionScreen` y configuración de pestañas inferiores. |
| **`v0.1.0-alpha`** | `main` | Inicialización del repositorio, estructura base de Expo y definición de paleta de colores. |