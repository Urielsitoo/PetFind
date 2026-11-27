// src/components/home/CreatePostSheet.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Image,
  Modal,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Animated,
  PanResponder,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // protege márgenes del notch y barra inferior
import { Ionicons } from '@expo/vector-icons'; // iconos vectoriales
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps'; // mapa interactivo y pin movible
import * as Location from 'expo-location'; // acceso al GPS y traducción de coordenadas a texto
import { pickImageNative } from '../shared/PhotoPickerField'; // abre cámara o galería nativa

// Plantilla de cada lugar que aparece en el buscador o en la vista previa del mapa.
interface LocationOption {
  id: string; // identificador único del lugar
  name: string; // nombre principal (ciudad, parque o calle)
  subtitle?: string; // estado, colonia o referencia corta
  latitude: number; // coordenada latitud
  longitude: number; // coordenada longitud
  distanceKm?: number; // distancia en km desde el usuario
}

// Datos que recibe este modal desde HomeScreen y lo que regresa al publicar.
interface CreatePostSheetProps {
  visible: boolean; // controla si el modal está abierto
  onClose: () => void; // función para cerrar el modal
  onPublish: (data: {
    caption: string;
    imageUri: string | null;
    location: string;
    latitude?: number;
    longitude?: number;
  }) => void;
}

// Fórmula de Haversine: calcula la distancia real en kilómetros entre dos puntos GPS.
const calcDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180; // pasa grados a radianes
  const dLat = toRad(lat2 - lat1); // diferencia de latitud
  const dLon = toRad(lon2 - lon1); // diferencia de longitud
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); // 6371 km es el radio de la Tierra
};

export const CreatePostSheet = ({ visible, onClose, onPublish }: CreatePostSheetProps) => {
  const insets = useSafeAreaInsets(); // lee el espacio seguro arriba y abajo del teléfono
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 16); // margen superior para Isla Dinámica
  const bottomPadding = Math.max(insets.bottom, 16); // margen inferior para la barra de gestos

  // Controla qué vista se muestra: editor ('compose'), lista de lugares ('locations') o mapa grande ('fullMap').
  const [step, setStep] = useState<'compose' | 'locations' | 'fullMap'>('compose');
  const [imageUri, setImageUri] = useState<string | null>(null); // ruta de la foto elegida
  const [caption, setCaption] = useState(''); // texto de la descripción
  const [selectedLocation, setSelectedLocation] = useState<LocationOption | null>(null); // ubicación confirmada
  const [discardVisible, setDiscardVisible] = useState(false); // muestra aviso al salir con cambios

  // Estados del GPS, buscador de ciudades y tarjeta de vista previa del mapa.
  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationQuery, setLocationQuery] = useState(''); // texto escrito en el buscador
  const [nearbyPlaces, setNearbyPlaces] = useState<LocationOption[]>([]); // lugares cerca del usuario
  const [searchResults, setSearchResults] = useState<LocationOption[]>([]); // resultados de búsqueda en vivo
  const [loadingLocation, setLoadingLocation] = useState(false); // prende el indicador de carga
  const [previewPlace, setPreviewPlace] = useState<LocationOption | null>(null); // lugar abierto en vista previa

  const previewPanY = useRef(new Animated.Value(0)).current; // posición vertical al deslizar la vista previa

  // Cierra la tarjeta de vista previa y regresa su posición vertical a cero.
  const closePreviewCard = () => {
    setPreviewPlace(null);
    previewPanY.setValue(0);
  };

  // Gesto táctil para deslizar hacia abajo la tarjeta "Vista previa del mapa" y cerrarla.
  const previewPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true, // detecta el toque inicial
      onMoveShouldSetPanResponder: (_, g) => g.dy > 4, // solo se activa si arrastra hacia abajo
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) previewPanY.setValue(g.dy); // mueve la tarjeta siguiendo el dedo
      },
      onPanResponderRelease: (_, g) => {
        // Si bajó más de 80px o lo soltó rápido, cierra la tarjeta; si no, rebota arriba.
        if (g.dy > 80 || g.vy > 0.5) {
          Animated.timing(previewPanY, {
            toValue: 450,
            duration: 170,
            useNativeDriver: true,
          }).start(closePreviewCard);
        } else {
          Animated.spring(previewPanY, {
            toValue: 0,
            damping: 20,
            stiffness: 220,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  // Cada vez que se abre el modal, reinicia al paso 1 (editor) y cierra avisos viejos.
  useEffect(() => {
    if (visible) {
      setStep('compose');
      setDiscardVisible(false);
      closePreviewCard();
    }
  }, [visible]);

  // Buscador en tiempo real usando OpenStreetMap (espera 450ms tras escribir para no saturar peticiones).
  useEffect(() => {
    const query = locationQuery.trim();
    if (step !== 'locations' || query.length < 2) {
      setSearchResults([]); // si borró el texto, limpia los resultados
      return;
    }

    let active = true; // evita actualizar estados si el usuario ya cerró la vista
    const timer = setTimeout(async () => {
      setLoadingLocation(true);
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=7&accept-language=es&q=${encodeURIComponent(query)}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': 'PetFindApp/1.0' }, // cabecera requerida por Nominatim
        });
        const data = await response.json();

        if (!active) return;

        // Convierte cada resultado de la API a nuestra plantilla LocationOption con distancia en km.
        if (Array.isArray(data) && data.length > 0) {
          const parsed: LocationOption[] = data.map((item: any, idx: number) => {
            const lat = parseFloat(item.lat);
            const lon = parseFloat(item.lon);
            const parts = String(item.display_name || '')
              .split(',')
              .map((s: string) => s.trim())
              .filter(Boolean);

            const mainName = item.name || parts[0] || query; // título del lugar
            const subAddress = parts.slice(1, 4).join(', '); // ciudad, estado y país

            return {
              id: `osm-${item.place_id || idx}`,
              name: mainName,
              subtitle: subAddress || undefined,
              latitude: lat,
              longitude: lon,
              distanceKm: userCoords
                ? calcDistanceKm(userCoords.latitude, userCoords.longitude, lat, lon)
                : undefined,
            };
          });
          setSearchResults(parsed);
        } else {
          // Respaldo con el geocodificador nativo del teléfono si Nominatim no trajo resultados.
          const geo = await Location.geocodeAsync(query);
          if (active && geo.length > 0) {
            setSearchResults([
              {
                id: `geo-${Date.now()}`,
                name: query,
                subtitle: 'Ubicación encontrada',
                latitude: geo[0].latitude,
                longitude: geo[0].longitude,
                distanceKm: userCoords
                  ? calcDistanceKm(userCoords.latitude, userCoords.longitude, geo[0].latitude, geo[0].longitude)
                  : undefined,
              },
            ]);
          } else if (active) {
            setSearchResults([]);
          }
        }
      } catch {
        // Si falla la conexión web, intenta buscar localmente con Expo Location.
        try {
          const geo = await Location.geocodeAsync(query);
          if (active && geo.length > 0) {
            setSearchResults([
              {
                id: `geo-${Date.now()}`,
                name: query,
                subtitle: 'Ubicación encontrada',
                latitude: geo[0].latitude,
                longitude: geo[0].longitude,
              },
            ]);
          }
        } catch {
          if (active) setSearchResults([]);
        }
      } finally {
        if (active) setLoadingLocation(false);
      }
    }, 450);

    return () => {
      active = false;
      clearTimeout(timer); // cancela el temporizador anterior si sigue escribiendo
    };
  }, [locationQuery, step, userCoords]);

  // Borra todo el borrador y cierra la pantalla de nueva publicación.
  const resetAndClose = () => {
    Keyboard.dismiss(); // esconde el teclado
    setImageUri(null);
    setCaption('');
    setSelectedLocation(null);
    setLocationQuery('');
    setSearchResults([]);
    closePreviewCard();
    setDiscardVisible(false);
    setStep('compose');
    onClose();
  };

  // Decide qué hacer al presionar la flecha atrás según el paso donde esté el usuario.
  const handleBackPress = () => {
    if (step === 'fullMap') {
      setStep('locations'); // del mapa grande regresa a la lista
      return;
    }
    if (step === 'locations') {
      closePreviewCard();
      setStep('compose'); // de la lista regresa al editor
      return;
    }

    // Si ya hay foto, texto o ubicación, pregunta antes de salir para no perder cambios.
    if (imageUri || caption.trim().length > 0 || selectedLocation) {
      Keyboard.dismiss();
      setDiscardVisible(true);
    } else {
      resetAndClose();
    }
  };

  // Abre cámara o galería en proporción 4:3 para evitar recortes raros.
  const handlePickPhoto = async (source: 'gallery' | 'camera') => {
    const uri = await pickImageNative(source, [4, 3]);
    if (uri) setImageUri(uri);
  };

  // Pide permiso de GPS y detecta tu ciudad y calle actual para mostrarlas en "Cerca de ti".
  const handleOpenLocations = async () => {
    Keyboard.dismiss();
    setStep('locations');
    closePreviewCard();
    setLoadingLocation(true);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync(); // pide permiso GPS
      if (status !== 'granted') {
        setLoadingLocation(false);
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced, // lectura rápida y precisa
      });
      const { latitude, longitude } = pos.coords;
      setUserCoords({ latitude, longitude });

      // Convierte latitud y longitud en nombre de ciudad y calle.
      const geo = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (geo.length > 0) {
        const g = geo[0];
        const cityLabel = [g.city || g.subregion, g.region].filter(Boolean).join(', ');
        const streetLabel = [g.street, g.district].filter(Boolean).join(', ');

        const detected: LocationOption[] = [];
        if (cityLabel) {
          detected.push({
            id: 'gps-city',
            name: cityLabel,
            subtitle: 'Tu ciudad actual',
            latitude,
            longitude,
            distanceKm: 0,
          });
        }
        if (streetLabel && streetLabel !== cityLabel) {
          detected.push({
            id: 'gps-street',
            name: streetLabel,
            subtitle: cityLabel || 'Ubicación exacta',
            latitude,
            longitude,
            distanceKm: 0,
          });
        }
        setNearbyPlaces(detected);
      }
    } catch {
      // Si falla el GPS, el buscador de arriba sigue funcionando normal.
    } finally {
      setLoadingLocation(false);
    }
  };

  // Actualiza las coordenadas del pin cuando el usuario toca otra calle o arrastra la foto en el mapa.
  const handleAdjustPreviewPin = async (coords: { latitude: number; longitude: number }) => {
    setPreviewPlace((prev) =>
      prev
        ? {
            ...prev,
            latitude: coords.latitude,
            longitude: coords.longitude,
            subtitle: 'Punto ajustado en el mapa',
          }
        : null
    );

    // Intenta leer la dirección exacta del nuevo punto donde se movió el pin.
    try {
      const geo = await Location.reverseGeocodeAsync(coords);
      if (geo.length > 0) {
        const g = geo[0];
        const exactLabel = [g.street || g.district, g.city || g.subregion].filter(Boolean).join(', ');
        if (exactLabel) {
          setPreviewPlace((prev) => (prev ? { ...prev, subtitle: exactLabel } : null));
        }
      }
    } catch {
      // Mantiene las nuevas coordenadas aunque no resuelva la calle.
    }
  };

  // Confirma la ubicación seleccionada y vuelve al editor principal.
  const handleConfirmLocation = () => {
    if (!previewPlace) return;
    setSelectedLocation(previewPlace);
    closePreviewCard();
    setStep('compose');
  };

  // Valida que exista foto o texto y envía la publicación completa a HomeScreen.
  const handlePublish = () => {
    if (!caption.trim() && !imageUri) {
      Alert.alert('Publicación vacía', 'Agrega una foto o escribe una descripción antes de compartir.');
      return;
    }

    onPublish({
      caption: caption.trim(),
      imageUri,
      location: selectedLocation ? selectedLocation.name : '',
      latitude: selectedLocation?.latitude, // latitud para el mapa propio del post
      longitude: selectedLocation?.longitude, // longitud para el mapa propio del post
    });
    resetAndClose();
  };

  // Si escribió 2 o más letras muestra resultados de búsqueda; si no, muestra los cercanos.
  const isSearching = locationQuery.trim().length >= 2;
  const visibleList = isSearching ? searchResults : nearbyPlaces;

  return (
    <Modal
      visible={visible} // controla visibilidad del modal completo
      animationType="slide" // sube desde abajo
      statusBarTranslucent // cubre también la barra de estado
      onRequestClose={handleBackPress} // soporta botón físico atrás en Android
    >
      <View style={[styles.screen, step !== 'fullMap' && { paddingTop: topPadding }]}>
        {step === 'compose' && (
          /* PASO 1: Editor principal de nueva publicación. */
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined} // empuja la vista al abrir teclado en iOS
          >
            {/* Barra superior con botón de regreso y título centrado. */}
            <View style={styles.topBar}>
              <TouchableOpacity
                style={styles.circleBackBtn} // botón circular blanco
                onPress={handleBackPress} // dispara validación de descartar
                activeOpacity={0.75}
              >
                <Ionicons name="chevron-back" size={24} color="#3D3425" />
              </TouchableOpacity>
              <Text style={styles.topBarTitle}>Nueva publicación</Text>
              {/* Espacio vacío de 40px para mantener el título centrado. */}
              <View style={{ width: 40 }} />
            </View>

            {/* Contenido desplazable: foto, descripción y ubicación. */}
            <ScrollView
              style={styles.composeScroll}
              contentContainerStyle={{ paddingBottom: 30 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled" // permite tocar botones aunque el teclado esté abierto
            >
              {/* Escenario de foto: si ya eligió muestra vista previa 4:3; si no, botones de Galería/Cámara. */}
              <View style={styles.photoStage}>
                {Boolean(imageUri) ? (
                  <View style={styles.photoPreviewCard}>
                    {/* Imagen seleccionada cubriendo el recuadro sin deformarse. */}
                    <Image source={{ uri: imageUri! }} style={styles.photoPreviewImg} resizeMode="cover" />
                    {/* Botón inferior izquierdo para cambiar la foto desde galería. */}
                    <TouchableOpacity
                      style={styles.changePhotoPill}
                      onPress={() => handlePickPhoto('gallery')}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="images-outline" size={14} color="#FFFFFF" />
                      <Text style={styles.changePhotoText}>Cambiar</Text>
                    </TouchableOpacity>
                    {/* Botón X superior derecho para quitar la foto actual. */}
                    <TouchableOpacity
                      style={styles.removePhotoBtn}
                      onPress={() => setImageUri(null)}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="close" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.emptyPhotoBox}>
                    {/* Círculo decorativo con huella cuando todavía no hay foto. */}
                    <View style={styles.emptyPhotoIconCircle}>
                      <Ionicons name="paw-outline" size={30} color="#8C7A5B" />
                    </View>
                    <Text style={styles.emptyPhotoTitle}>Agrega una foto de tu mascota</Text>
                    {/* Fila con los botones de Galería (oscuro) y Cámara (crema). */}
                    <View style={styles.photoPillsRow}>
                      <TouchableOpacity
                        style={styles.photoSourceBtn} // botón principal Galería
                        onPress={() => handlePickPhoto('gallery')}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="images-outline" size={18} color="#FFF8DF" />
                        <Text style={styles.photoSourceBtnText}>Galería</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.photoSourceBtnSecondary} // botón secundario Cámara
                        onPress={() => handlePickPhoto('camera')}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="camera-outline" size={18} color="#3D3425" />
                        <Text style={styles.photoSourceBtnSecText}>Cámara</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>

              {/* Campo multilínea abierto para escribir la descripción de la publicación. */}
              <TextInput
                style={styles.captionInput}
                placeholder="Agrega una descripción..."
                placeholderTextColor="#9A8E7D"
                multiline // permite escribir varios renglones
                value={caption}
                onChangeText={setCaption} // guarda cada letra en el estado caption
              />

              {/* Línea delgada que separa la descripción de la opción de ubicación. */}
              <View style={styles.divider} />

              {/* Fila interactiva para abrir el buscador de ubicaciones o ver la ciudad elegida. */}
              <TouchableOpacity
                style={styles.optionRow} // alinea icono, texto y flecha/X en fila
                onPress={handleOpenLocations} // pasa al paso 2 y lee el GPS
                activeOpacity={0.75}
              >
                {/* Círculo izquierdo con el icono de pin de ubicación. */}
                <View style={styles.optionIconWrap}>
                  <Ionicons name="location-outline" size={22} color="#3D3425" />
                </View>

                {/* Columna central: muestra el nombre del lugar o el texto "Agregar ubicación". */}
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionTitle}>
                    {selectedLocation ? selectedLocation.name : 'Agregar ubicación'}
                  </Text>
                  {/* Si la ubicación tiene subtítulo (colonia/calle), lo muestra abajo en 1 línea. */}
                  {Boolean(selectedLocation?.subtitle) && (
                    <Text style={styles.optionSub} numberOfLines={1}>
                      {selectedLocation?.subtitle}
                    </Text>
                  )}
                </View>

                {/* Si ya hay ubicación muestra la X para quitarla; si no, muestra la flecha >. */}
                {selectedLocation ? (
                  <TouchableOpacity
                    onPress={() => setSelectedLocation(null)} // borra la ubicación elegida
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} // agranda área táctil
                    activeOpacity={0.7}
                  >
                    <Ionicons name="close" size={20} color="#8C8275" />
                  </TouchableOpacity>
                ) : (
                  <Ionicons name="chevron-forward" size={20} color="#8C8275" />
                )}
              </TouchableOpacity>

              {/* Texto informativo pequeño debajo de la fila de ubicación. */}
              <Text style={styles.locationFootnote}>
                Las personas con las que compartes este contenido pueden ver la ubicación que etiquetas y visualizarla en el mapa.
              </Text>
            </ScrollView>

            {/* Pie fijo inferior con el botón principal "Compartir". */}
            <View style={[styles.bottomFooter, { paddingBottom: bottomPadding }]}>
              <TouchableOpacity
                style={styles.shareButton} // botón ancho café oscuro
                onPress={handlePublish} // valida y envía la publicación
                activeOpacity={0.85}
              >
                <Text style={styles.shareButtonText}>Compartir</Text>
              </TouchableOpacity>
            </View>

            {/* Ventana emergente de confirmación si intenta salir teniendo foto o texto sin guardar. */}
            {discardVisible && (
              <View style={styles.discardOverlay}>
                {/* Fondo oscurecido: tocar afuera cierra el aviso y regresa al editor. */}
                <TouchableOpacity
                  style={StyleSheet.absoluteFill}
                  activeOpacity={1}
                  onPress={() => setDiscardVisible(false)}
                />
                {/* Tarjeta inferior con los botones Descartar y Cancelar. */}
                <View style={[styles.discardSheet, { paddingBottom: bottomPadding + 6 }]}>
                  <Text style={styles.discardMessage}>
                    Si sales ahora, se descartarán los cambios de tu publicación.
                  </Text>
                  <TouchableOpacity
                    style={styles.discardDangerBtn} // botón rojo suave para borrar borrador
                    onPress={resetAndClose}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.discardDangerText}>Descartar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.discardCancelBtn} // botón crema para seguir editando
                    onPress={() => setDiscardVisible(false)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.discardCancelText}>Cancelar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </KeyboardAvoidingView>
        )}

        {step === 'locations' && (
          /* PASO 2: Buscador de ciudades/lugares y tarjeta deslizable "Vista previa del mapa". */
          <View style={{ flex: 1 }}>
            {/* Barra superior: botón GPS a la izquierda, título al centro y X para volver a la derecha. */}
            <View style={styles.topBar}>
              <TouchableOpacity
                style={styles.circleBackBtn}
                onPress={() => {
                  setLocationQuery(''); // limpia búsqueda
                  handleOpenLocations(); // vuelve a leer tu GPS actual
                }}
                activeOpacity={0.75}
              >
                <Ionicons name="navigate" size={19} color="#3D3425" />
              </TouchableOpacity>
              <Text style={styles.topBarTitle}>Ubicaciones</Text>
              <TouchableOpacity
                style={styles.circleBackBtn}
                onPress={() => {
                  closePreviewCard();
                  setStep('compose'); // regresa al editor sin guardar cambios
                }}
                activeOpacity={0.75}
              >
                <Ionicons name="close" size={22} color="#3D3425" />
              </TouchableOpacity>
            </View>

            {/* Encabezado explicativo corto arriba del buscador. */}
            <View style={styles.locIntro}>
              <Text style={styles.locIntroTitle}>Elige una ubicación para etiquetar</Text>
              <Text style={styles.locIntroSub}>
                Busca cualquier ciudad, parque o colonia y ajusta el punto exacto en el mapa.
              </Text>
            </View>

            {/* Caja de búsqueda en tiempo real con lupa, spinner de carga y botón X para limpiar. */}
            <View style={styles.locSearchBox}>
              <Ionicons name="search-outline" size={18} color="#8C8275" />
              <TextInput
                style={styles.locSearchInput}
                placeholder="Buscar ciudad, colonia o lugar..."
                placeholderTextColor="#9A8E7D"
                value={locationQuery}
                onChangeText={setLocationQuery} // activa el buscador en vivo
                returnKeyType="search"
              />
              {loadingLocation ? (
                <ActivityIndicator size="small" color="#3D3425" /> // gira mientras busca
              ) : locationQuery.length > 0 ? (
                <TouchableOpacity onPress={() => setLocationQuery('')} activeOpacity={0.7}>
                  <Ionicons name="close-circle" size={18} color="#A09382" />
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Lista desplazable: muestra "Cerca de ti" o "Resultados de búsqueda". */}
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40 }}
              keyboardShouldPersistTaps="handled"
            >
              {/* Etiqueta de sección encima de los resultados. */}
              {visibleList.length > 0 && (
                <Text style={styles.listSectionLabel}>
                  {isSearching ? 'Resultados de búsqueda' : 'Cerca de ti'}
                </Text>
              )}

              {/* Aviso vacío cuando no hubo coincidencias o aún no se escribe nada. */}
              {!loadingLocation && visibleList.length === 0 && (
                <View style={styles.emptySearchBox}>
                  <Ionicons name="map-outline" size={28} color="#A09382" />
                  <Text style={styles.emptySearchText}>
                    {isSearching
                      ? `No se encontraron resultados para "${locationQuery.trim()}". Intenta con otra ciudad o calle.`
                      : 'Escribe el nombre de una ciudad, colonia o parque arriba para buscar.'}
                  </Text>
                </View>
              )}

              {/* Dibuja cada fila de lugar con una única palomita activa a la derecha. */}
              {visibleList.map((place) => {
                // Solo permite una palomita: prioriza el lugar en vista previa o el ya confirmado.
                const isSelected = previewPlace
                  ? previewPlace.id === place.id
                  : selectedLocation?.name === place.name;

                return (
                  <TouchableOpacity
                    key={place.id}
                    style={styles.placeRow}
                    onPress={() => {
                      Keyboard.dismiss(); // baja el teclado para ver bien el mapa
                      previewPanY.setValue(0);
                      setPreviewPlace(place); // abre la vista previa del mapa
                    }}
                    activeOpacity={0.75}
                  >
                    {/* Icono circular de ubicación a la izquierda. */}
                    <View style={styles.placePinCircle}>
                      <Ionicons name="location-outline" size={18} color="#3D3425" />
                    </View>
                    {/* Nombre principal del lugar y su subtítulo o distancia. */}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.placeName} numberOfLines={1}>
                        {place.name}
                      </Text>
                      <Text style={styles.placeDist} numberOfLines={1}>
                        {place.subtitle
                          ? place.subtitle
                          : place.distanceKm !== undefined
                            ? place.distanceKm < 1
                              ? 'A menos de 1 km'
                              : `${Math.round(place.distanceKm)} km`
                            : 'Toca para ver en el mapa'}
                      </Text>
                    </View>
                    {/* Distancia en km a la derecha cuando el lugar no está seleccionado. */}
                    {place.distanceKm !== undefined && place.distanceKm > 0 && !isSelected && (
                      <Text style={styles.placeKmBadge}>
                        {place.distanceKm < 1 ? '<1 km' : `${Math.round(place.distanceKm)} km`}
                      </Text>
                    )}
                    {/* Palomita café oscura solo en el lugar seleccionado. */}
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={22} color="#3D3425" />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Tarjeta inferior "Vista previa del mapa" deslizable hacia abajo y con botón de expandir. */}
            {previewPlace && (
              <View style={styles.previewOverlay}>
                {/* Fondo semitransparente: tocar afuera cierra la vista previa. */}
                <TouchableOpacity
                  style={StyleSheet.absoluteFill}
                  activeOpacity={1}
                  onPress={closePreviewCard}
                />
                <Animated.View
                  style={[
                    styles.previewCard,
                    { paddingBottom: bottomPadding + 6, transform: [{ translateY: previewPanY }] },
                  ]}
                >
                  {/* Zona superior arrastrable hacia abajo (barrita gris + título + nombre del lugar). */}
                  <View {...previewPanResponder.panHandlers}>
                    <View style={styles.previewHandle} />

                    <View style={styles.previewHeader}>
                      <TouchableOpacity onPress={closePreviewCard} activeOpacity={0.7}>
                        <Text style={styles.previewCancel}>Cancelar</Text>
                      </TouchableOpacity>
                      <Text style={styles.previewTitle}>Vista previa del mapa</Text>
                      <View style={{ width: 64 }} />
                    </View>

                    <Text style={styles.previewPlaceName} numberOfLines={1}>
                      {previewPlace.name}
                    </Text>
                    <Text style={styles.previewSub} numberOfLines={1}>
                      {previewPlace.subtitle || 'Toca el mapa o arrastra el pin para ajustar el punto'}
                    </Text>
                  </View>

                  {/* Recuadro del mapa interactivo con pin movible y botón expandir en la esquina derecha. */}
                  <View style={styles.previewMapBox}>
                    <MapView
                      key={`mini-${previewPlace.id}`} // recentra al cambiar de lugar
                      provider={PROVIDER_DEFAULT}
                      style={{ flex: 1 }}
                      initialRegion={{
                        latitude: previewPlace.latitude,
                        longitude: previewPlace.longitude,
                        latitudeDelta: 0.015,
                        longitudeDelta: 0.015,
                      }}
                      onPress={(e) => handleAdjustPreviewPin(e.nativeEvent.coordinate)} // mueve el pin al tocar
                    >
                      <Marker
                        coordinate={{
                          latitude: previewPlace.latitude,
                          longitude: previewPlace.longitude,
                        }}
                        draggable // permite arrastrar la foto con el dedo
                        onDragEnd={(e) => handleAdjustPreviewPin(e.nativeEvent.coordinate)}
                      >
                        {/* Miniatura cuadrada de la foto (o huella si no hay foto) como pin. */}
                        <View style={styles.mapThumbPin}>
                          {Boolean(imageUri) ? (
                            <Image source={{ uri: imageUri! }} style={styles.mapThumbImg} resizeMode="cover" />
                          ) : (
                            <View style={styles.mapThumbFallback}>
                              <Ionicons name="paw" size={20} color="#FFF8DF" />
                            </View>
                          )}
                        </View>
                      </Marker>
                    </MapView>

                    {/* Etiqueta flotante inferior izquierda recordando que se puede mover el pin. */}
                    <View style={styles.dragHintPill} pointerEvents="none">
                      <Ionicons name="move-outline" size={12} color="#3D3425" />
                      <Text style={styles.dragHintText}>Toca o arrastra el pin</Text>
                    </View>

                    {/* Botón inferior derecho para pasar al paso 3 (mapa a pantalla completa). */}
                    <TouchableOpacity
                      style={styles.expandMapBtn}
                      onPress={() => setStep('fullMap')}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="expand-outline" size={19} color="#3D3425" />
                    </TouchableOpacity>
                  </View>

                  {/* Botón principal "Agregar" para confirmar esta ubicación. */}
                  <TouchableOpacity
                    style={styles.shareButton}
                    onPress={handleConfirmLocation}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.shareButtonText}>Agregar</Text>
                  </TouchableOpacity>
                </Animated.View>
              </View>
            )}
          </View>
        )}

        {step === 'fullMap' && previewPlace && (
          /* PASO 3: Mapa independiente a pantalla completa para mover el pin con comodidad. */
          <View style={styles.fullMapScreen}>
            <MapView
              key={`full-${previewPlace.id}`} // centra en el punto actual
              provider={PROVIDER_DEFAULT}
              style={{ flex: 1 }} // ocupa el 100% de la pantalla
              initialRegion={{
                latitude: previewPlace.latitude,
                longitude: previewPlace.longitude,
                latitudeDelta: 0.012,
                longitudeDelta: 0.012,
              }}
              onPress={(e) => handleAdjustPreviewPin(e.nativeEvent.coordinate)} // mueve el pin al tocar
            >
              <Marker
                coordinate={{
                  latitude: previewPlace.latitude,
                  longitude: previewPlace.longitude,
                }}
                draggable // permite arrastrar el pin en pantalla grande
                onDragEnd={(e) => handleAdjustPreviewPin(e.nativeEvent.coordinate)}
              >
                <View style={styles.mapThumbPin}>
                  {Boolean(imageUri) ? (
                    <Image source={{ uri: imageUri! }} style={styles.mapThumbImg} resizeMode="cover" />
                  ) : (
                    <View style={styles.mapThumbFallback}>
                      <Ionicons name="paw" size={20} color="#FFF8DF" />
                    </View>
                  )}
                </View>
              </Marker>
            </MapView>

            {/* Barra flotante superior: flecha para volver al mapa chico y cápsula con el nombre del lugar. */}
            <View style={[styles.fullMapTopBar, { top: topPadding }]}>
              <TouchableOpacity
                style={styles.fullMapCircleBtn}
                onPress={() => setStep('locations')} // regresa a la lista con la vista previa
                activeOpacity={0.85}
              >
                <Ionicons name="chevron-back" size={24} color="#3D3425" />
              </TouchableOpacity>

              <View style={styles.fullMapTitlePill}>
                <Ionicons name="location" size={15} color="#3D3425" />
                <Text style={styles.fullMapTitleText} numberOfLines={1}>
                  {previewPlace.name}
                </Text>
              </View>

              <View style={{ width: 44 }} />
            </View>

            {/* Botón flotante inferior "Agregar" directo desde el mapa grande. */}
            <View style={[styles.fullMapBottomBar, { bottom: bottomPadding + 6 }]}>
              <TouchableOpacity
                style={styles.shareButton}
                onPress={handleConfirmLocation}
                activeOpacity={0.85}
              >
                <Text style={styles.shareButtonText}>Agregar</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  // Contenedor principal en crema oficial y barra superior con botón circular.
  screen: {
    flex: 1,
    backgroundColor: '#FFF8DF', // fondo crema PetFind
  },
  topBar: {
    flexDirection: 'row', // alinea flecha, título y espacio derecho
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  circleBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20, // círculo perfecto
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topBarTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#3D3425',
  },
  composeScroll: {
    flex: 1,
    paddingHorizontal: 18,
  },
  // Escenario central que mantiene la foto en proporción 4:3 para evitar recortes.
  photoStage: {
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 16,
  },
  photoPreviewCard: {
    width: '86%',
    aspectRatio: 4 / 3, // misma proporción que la cámara
    borderRadius: 18,
    overflow: 'hidden', // recorta la imagen a las esquinas redondeadas
    backgroundColor: '#E8DFCE',
    position: 'relative',
    shadowColor: '#3D3425',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 6,
  },
  photoPreviewImg: {
    width: '100%',
    height: '100%',
  },
  // Botones flotantes sobre la foto (Cambiar y X de quitar).
  changePhotoPill: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(61, 52, 37, 0.82)', // café translúcido legible sobre cualquier foto
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
  },
  changePhotoText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Caja blanca que aparece cuando aún no se elige fotografía.
  emptyPhotoBox: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    paddingVertical: 24,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  emptyPhotoIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  emptyPhotoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3D3425',
    marginBottom: 14,
  },
  photoPillsRow: {
    flexDirection: 'row', // pone Galería y Cámara lado a lado
    gap: 10,
    width: '100%',
  },
  photoSourceBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#3D3425', // café oscuro principal
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  photoSourceBtnText: {
    color: '#FFF8DF',
    fontSize: 14,
    fontWeight: '700',
  },
  photoSourceBtnSecondary: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F5EFE0', // crema secundario
    borderWidth: 1,
    borderColor: '#E8DFCE',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  photoSourceBtnSecText: {
    color: '#3D3425',
    fontSize: 14,
    fontWeight: '700',
  },
  // Campo de descripción, divisor y fila tocable de ubicación.
  captionInput: {
    minHeight: 82,
    fontSize: 15,
    color: '#3D3425',
    textAlignVertical: 'top', // alinea el cursor arriba en Android
    paddingVertical: 6,
  },
  divider: {
    height: 1,
    backgroundColor: '#E8DFCE',
    marginVertical: 10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 12,
  },
  optionIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#3D3425',
  },
  optionSub: {
    fontSize: 12,
    color: '#8C8275',
    marginTop: 1,
  },
  locationFootnote: {
    fontSize: 12,
    color: '#8C8275',
    lineHeight: 17,
    marginTop: 4,
  },
  // Pie fijo inferior y botón café oscuro ("Compartir" / "Agregar").
  bottomFooter: {
    paddingHorizontal: 18,
    paddingTop: 10,
    backgroundColor: '#FFF8DF',
    borderTopWidth: 1,
    borderTopColor: '#EFECE6',
  },
  shareButton: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#3D3425',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shareButtonText: {
    color: '#FFF8DF',
    fontSize: 15,
    fontWeight: '700',
  },
  // Tarjeta de confirmación para descartar cambios al salir.
  discardOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'flex-end',
  },
  discardSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 22,
    gap: 10,
  },
  discardMessage: {
    fontSize: 14,
    color: '#6E6252',
    textAlign: 'center',
    marginBottom: 6,
    lineHeight: 20,
  },
  discardDangerBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FFEBEE', // rojo suave de alerta
    justifyContent: 'center',
    alignItems: 'center',
  },
  discardDangerText: {
    color: '#E53935',
    fontSize: 15,
    fontWeight: '700',
  },
  discardCancelBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  discardCancelText: {
    color: '#3D3425',
    fontSize: 15,
    fontWeight: '700',
  },
  // Estilos del buscador de ubicaciones y lista de lugares.
  locIntro: {
    paddingHorizontal: 24,
    alignItems: 'center',
    marginBottom: 14,
  },
  locIntroTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#3D3425',
    marginBottom: 4,
  },
  locIntroSub: {
    fontSize: 12,
    color: '#8C8275',
    textAlign: 'center',
    lineHeight: 17,
  },
  locSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 18,
    marginBottom: 12,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    gap: 8,
  },
  locSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#3D3425',
  },
  listSectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8C8275',
    marginBottom: 6,
    marginTop: 2,
    textTransform: 'uppercase', // muestra "CERCA DE TI" en mayúsculas
    letterSpacing: 0.4,
  },
  emptySearchBox: {
    alignItems: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
    gap: 10,
  },
  emptySearchText: {
    fontSize: 13,
    color: '#8C8275',
    textAlign: 'center',
    lineHeight: 19,
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EFECE6',
    gap: 10,
  },
  placePinCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeName: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#3D3425',
  },
  placeDist: {
    fontSize: 12,
    color: '#8C8275',
    marginTop: 2,
  },
  placeKmBadge: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#8C7A5B',
  },
  // Tarjeta deslizable "Vista previa del mapa", botón de expandir y pin con foto.
  previewOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'flex-end',
  },
  previewCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -5 }, // sombra hacia arriba para contraste
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 14,
  },
  previewHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E0D7C6', // rayita gris para arrastrar hacia abajo
    alignSelf: 'center',
    marginBottom: 12,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  previewCancel: {
    fontSize: 15,
    color: '#6E6252',
    fontWeight: '600',
    width: 64,
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#3D3425',
  },
  previewPlaceName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#3D3425',
    textAlign: 'center',
  },
  previewSub: {
    fontSize: 12.5,
    color: '#8C8275',
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 12,
  },
  previewMapBox: {
    height: 230, // altura compacta de la vista previa
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    marginBottom: 16,
    position: 'relative',
  },
  dragHintPill: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dragHintText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#3D3425',
  },
  expandMapBtn: {
    position: 'absolute',
    bottom: 10,
    right: 10, // esquina inferior derecha del mapa chico
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8DFCE',
  },
  mapThumbPin: {
    width: 52,
    height: 52,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: '#3D3425',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  mapThumbImg: {
    width: '100%',
    height: '100%',
  },
  mapThumbFallback: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#3D3425',
  },
  // Vista completa del mapa expandido (paso 3) con controles flotantes arriba y abajo.
  fullMapScreen: {
    flex: 1,
    backgroundColor: '#E8DFCE',
    position: 'relative',
  },
  fullMapTopBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  fullMapCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 5,
  },
  fullMapTitlePill: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 5,
  },
  fullMapTitleText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3D3425',
  },
  fullMapBottomBar: {
    position: 'absolute',
    left: 18,
    right: 18,
  },
});