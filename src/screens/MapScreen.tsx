// src/screens/MapScreen.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
  Alert,
  Linking,
  StatusBar,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Marker, Circle, PROVIDER_DEFAULT, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '../components/shared/BottomSheet';
import { LostPetCard, LostPetReport, getDistanceKm } from '../components/map/LostPetCard';
import { ReportLostPetSheet, NewLostPetPayload } from '../components/map/ReportLostPetSheet';

// Reglas principales: perímetro de 200 metros, máximo 5 días en "Recientes" y 24 horas antes de borrar un "Encontrado".
const NEARBY_RADIUS_METERS = 200;
const NEARBY_RADIUS_KM = NEARBY_RADIUS_METERS / 1000;
const RECENT_MAX_MS = 5 * 24 * 60 * 60 * 1000;
const FOUND_TTL_MS = 24 * 60 * 60 * 1000;

// ID temporal del usuario en sesión; al conectar Firebase se cambia por el UID real de Google/Auth.
const CURRENT_USER_ID = 'local-user-1';

const DEFAULT_COORDS = {
  latitude: 26.314,
  longitude: -98.834,
};

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const miniMapRef = useRef<MapView | null>(null);
  const fullMapRef = useRef<MapView | null>(null);

  const [activeFilter, setActiveFilter] = useState<'Todos' | 'Perros' | 'Gatos' | 'Recientes'>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [reports, setReports] = useState<LostPetReport[]>([]);

  const [reportSheetVisible, setReportSheetVisible] = useState(false);
  const [editingReport, setEditingReport] = useState<LostPetReport | null>(null);
  const [optionsReport, setOptionsReport] = useState<LostPetReport | null>(null);
  const [mapExpanded, setMapExpanded] = useState(false);

  const [userCoords, setUserCoords] = useState(DEFAULT_COORDS);
  const [hasLocationPermission, setHasLocationPermission] = useState(false);

  // Al entrar a la pantalla pide permiso de GPS y mueve el mapa automáticamente hacia la ubicación del usuario.
  useEffect(() => {
    let active = true;

    const loadUserLocation = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;

        if (active) setHasLocationPermission(true);

        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        if (active) {
          const nextCoords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          setUserCoords(nextCoords);

          miniMapRef.current?.animateToRegion(
            {
              ...nextCoords,
              latitudeDelta: 0.007,
              longitudeDelta: 0.007,
            },
            600
          );
        }
      } catch {
        // Si no hay GPS disponible mantiene las coordenadas por defecto.
      }
    };

    loadUserLocation();
    return () => {
      active = false;
    };
  }, []);

  // Revisa cada minuto si algún reporte marcado como "Encontrado" ya cumplió 24 horas para eliminarlo solo.
  useEffect(() => {
    const cleanExpiredFound = () => {
      const now = Date.now();
      setReports((prev) =>
        prev.filter((r) => !(r.status === 'found' && r.foundAt && now - r.foundAt >= FOUND_TTL_MS))
      );
    };

    const interval = setInterval(cleanExpiredFound, 60000);
    return () => clearInterval(interval);
  }, []);

  const initialRegion: Region = {
    latitude: userCoords.latitude,
    longitude: userCoords.longitude,
    latitudeDelta: 0.007,
    longitudeDelta: 0.007,
  };

  const handleCenterOnUser = (expanded: boolean) => {
    const targetRef = expanded ? fullMapRef.current : miniMapRef.current;
    targetRef?.animateToRegion(
      {
        latitude: userCoords.latitude,
        longitude: userCoords.longitude,
        latitudeDelta: 0.007,
        longitudeDelta: 0.007,
      },
      450
    );
  };

  const handleFocusPetOnMap = (report: LostPetReport) => {
    miniMapRef.current?.animateToRegion(
      {
        latitude: report.latitude,
        longitude: report.longitude,
        latitudeDelta: 0.006,
        longitudeDelta: 0.006,
      },
      450
    );
  };

  const handleOpenCreateReport = () => {
    setEditingReport(null);
    setReportSheetVisible(true);
  };

  // Esta función guarda un reporte nuevo o actualiza uno existente si el usuario entró desde "Editar".
  const handleSubmitReport = (payload: NewLostPetPayload) => {
    if (editingReport) {
      setReports((prev) =>
        prev.map((item) =>
          item.id === editingReport.id
            ? {
                ...item,
                petName: payload.petName,
                species: payload.species,
                breed: payload.breed,
                details: payload.details,
                zone: payload.zone,
                phone: payload.phone,
                imageUrl: payload.imageUrl,
                latitude: payload.latitude,
                longitude: payload.longitude,
              }
            : item
        )
      );
      setEditingReport(null);
      return;
    }

    const newReport: LostPetReport = {
      id: Date.now().toString(),
      ownerId: CURRENT_USER_ID,
      createdAt: Date.now(),
      status: 'lost',
      petName: payload.petName,
      species: payload.species,
      breed: payload.breed,
      details: payload.details,
      zone: payload.zone,
      phone: payload.phone,
      imageUrl: payload.imageUrl,
      timeAgo: 'Hace un momento',
      latitude: payload.latitude,
      longitude: payload.longitude,
    };

    setReports((prev) => [newReport, ...prev]);
    handleFocusPetOnMap(newReport);
  };

  // Funciones del menú de 3 puntos (solo para el dueño): editar, marcar como encontrado o eliminar.
  const handleEditSelectedReport = () => {
    if (!optionsReport) return;
    const target = optionsReport;
    setOptionsReport(null);
    setTimeout(() => {
      setEditingReport(target);
      setReportSheetVisible(true);
    }, 280);
  };

  const handleMarkAsFound = () => {
    if (!optionsReport) return;
    const targetId = optionsReport.id;
    setReports((prev) =>
      prev.map((item) =>
        item.id === targetId
          ? { ...item, status: 'found', foundAt: Date.now() }
          : item
      )
    );
    setOptionsReport(null);
  };

  const handleDeleteSelectedReport = () => {
    if (!optionsReport) return;
    const target = optionsReport;
    setOptionsReport(null);

    Alert.alert(
      'Eliminar reporte',
      `¿Seguro que deseas borrar el reporte de ${target.petName}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            setReports((prev) => prev.filter((item) => item.id !== target.id));
          },
        },
      ]
    );
  };

  // Abre WhatsApp directo con un mensaje prellenado hacia el número del dueño.
  const handleContactWhatsApp = (report: LostPetReport) => {
    const message = encodeURIComponent(
      `Hola, vi tu reporte en PetFind sobre ${report.petName} (${report.breed}) en ${report.zone}.`
    );
    const url = `https://wa.me/52${report.phone}?text=${message}`;
    Linking.openURL(url).catch(() => {
      Alert.alert('No se pudo abrir WhatsApp', `Puedes marcar o escribir al: ${report.phone}`);
    });
  };

  // Filtra por búsqueda, especie, límite de 5 días en "Recientes" y oculta los encontrados que ya pasaron 24h.
  const now = Date.now();
  const filteredReports = reports.filter((item) => {
    if (item.status === 'found' && item.foundAt && now - item.foundAt >= FOUND_TTL_MS) {
      return false;
    }

    let matchesCategory = true;
    if (activeFilter === 'Recientes') {
      matchesCategory = now - item.createdAt <= RECENT_MAX_MS;
    } else if (activeFilter === 'Perros' || activeFilter === 'Gatos') {
      matchesCategory = item.species === activeFilter;
    }

    const query = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !query ||
      item.petName.toLowerCase().includes(query) ||
      item.zone.toLowerCase().includes(query) ||
      item.breed.toLowerCase().includes(query) ||
      item.details.toLowerCase().includes(query);

    return matchesCategory && matchesSearch;
  });

  // Divide los reportes en los que están dentro de tu perímetro de 200 m y los reportes en general fuera de tu zona.
  const nearbyReports = filteredReports.filter(
    (r) => getDistanceKm(userCoords.latitude, userCoords.longitude, r.latitude, r.longitude) <= NEARBY_RADIUS_KM
  );
  const generalReports = filteredReports.filter(
    (r) => getDistanceKm(userCoords.latitude, userCoords.longitude, r.latitude, r.longitude) > NEARBY_RADIUS_KM
  );

  const activeLostNearbyCount = nearbyReports.filter((r) => r.status === 'lost').length;

  // Dibuja los pines circulares en el mapa; el borde se pone rojo si está perdido y verde si ya fue encontrado.
  const renderPetMarkers = (list: LostPetReport[]) =>
    list.map((report) => {
      const isFound = report.status === 'found';
      return (
        <Marker
          key={report.id}
          coordinate={{ latitude: report.latitude, longitude: report.longitude }}
          title={`${report.petName} (${isFound ? 'Encontrado' : 'Perdido'})`}
          description={`${report.breed} • ${report.zone}`}
        >
          <View style={[styles.customPinOuter, isFound && styles.customPinOuterFound]}>
            {Boolean(report.imageUrl) ? (
              <Image source={{ uri: report.imageUrl }} style={styles.customPinImage} resizeMode="cover" />
            ) : (
              <View style={[styles.customPinFallback, isFound && styles.customPinFallbackFound]}>
                <Ionicons name={isFound ? 'checkmark' : 'paw'} size={18} color="#FFFFFF" />
              </View>
            )}
          </View>
        </Marker>
      );
    });

  const expandedTopPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 16);
  const expandedBottomPadding = Math.max(insets.bottom, 20);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF8DF" />

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Mascotas Perdidas</Text>
          <Text style={styles.subtitle}>Reportes activos en tu comunidad</Text>
        </View>

        {/* Barra de búsqueda junto al botón único de Reportar. */}
        <View style={styles.searchRow}>
          <View style={styles.searchContainer}>
            <Ionicons name="search-outline" size={19} color="#8C8275" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar por zona o raza..."
              placeholderTextColor="#A09382"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>

          <TouchableOpacity
            style={styles.reportTopButton}
            onPress={handleOpenCreateReport}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={20} color="#FFF8DF" />
            <Text style={styles.reportTopText}>Reportar</Text>
          </TouchableOpacity>
        </View>

        {/* Filtros horizontales: Todos, Perros, Gatos y Recientes. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtersScroll}>
          {(['Todos', 'Perros', 'Gatos', 'Recientes'] as const).map((filter) => (
            <TouchableOpacity
              key={filter}
              style={[styles.filterChip, activeFilter === filter && styles.filterChipActive]}
              onPress={() => setActiveFilter(filter)}
              activeOpacity={0.8}
            >
              <Text style={[styles.filterText, activeFilter === filter && styles.filterTextActive]}>
                {filter}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Mapa principal con el perímetro azul de 200 m, el contador de alertas y el botón para expandirlo. */}
        <View style={styles.mapCard}>
          <MapView
            ref={miniMapRef}
            provider={PROVIDER_DEFAULT}
            style={styles.map}
            initialRegion={initialRegion}
            showsUserLocation={hasLocationPermission}
            showsMyLocationButton={false}
          >
            <Circle
              center={userCoords}
              radius={NEARBY_RADIUS_METERS}
              strokeWidth={2}
              strokeColor="rgba(37, 99, 235, 0.75)"
              fillColor="rgba(37, 99, 235, 0.14)"
            />

            {!hasLocationPermission && (
              <Marker coordinate={userCoords} title="Tu ubicación">
                <View style={styles.userDotOuter}>
                  <View style={styles.userDotInner} />
                </View>
              </Marker>
            )}

            {renderPetMarkers(filteredReports)}
          </MapView>

          <View style={styles.mapBadge}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: activeLostNearbyCount > 0 ? '#E53935' : '#8C8275' },
              ]}
            />
            <Text style={styles.mapBadgeText}>
              {activeLostNearbyCount > 0
                ? `${activeLostNearbyCount} ${activeLostNearbyCount === 1 ? 'reporte activo' : 'reportes activos'} en tu zona`
                : 'Sin reportes activos en tu zona'}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.expandMapBtn}
            onPress={() => setMapExpanded(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="expand-outline" size={19} color="#3D3425" />
          </TouchableOpacity>
        </View>

        {/* Sección 1: reportes dentro de tu perímetro cercano. */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Ayudemos a encontrarlos</Text>
          <Text style={styles.sectionCount}>{nearbyReports.length} en tu zona</Text>
        </View>

        {nearbyReports.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="location-outline" size={28} color="#3D3425" />
            </View>
            <Text style={styles.emptyTitle}>Sin reportes dentro de tu perímetro</Text>
            <Text style={styles.emptySubtitle}>
              Todo tranquilo alrededor de tu ubicación. Si viste una mascota extraviada, toca el botón Reportar arriba.
            </Text>
          </View>
        ) : (
          nearbyReports.map((report) => (
            <LostPetCard
              key={report.id}
              report={report}
              isOwner={report.ownerId === CURRENT_USER_ID}
              distanceKm={getDistanceKm(
                userCoords.latitude,
                userCoords.longitude,
                report.latitude,
                report.longitude
              )}
              onContact={handleContactWhatsApp}
              onFocusOnMap={handleFocusPetOnMap}
              onOpenOptions={setOptionsReport}
            />
          ))
        )}

        {/* Sección 2: reportes en general que están fuera de tu zona pero siguen visibles para toda la comunidad. */}
        {generalReports.length > 0 && (
          <View style={styles.outOfRangeSection}>
            <View style={styles.outOfRangeHeader}>
              <Ionicons name="earth-outline" size={18} color="#3D3425" />
              <Text style={styles.outOfRangeTitle}>Reportes en general (fuera de tu zona)</Text>
              <Text style={styles.sectionCount}>{generalReports.length}</Text>
            </View>

            {generalReports.map((report) => (
              <LostPetCard
                key={report.id}
                report={report}
                isOwner={report.ownerId === CURRENT_USER_ID}
                distanceKm={getDistanceKm(
                  userCoords.latitude,
                  userCoords.longitude,
                  report.latitude,
                  report.longitude
                )}
                outOfRange
                onContact={handleContactWhatsApp}
                onFocusOnMap={handleFocusPetOnMap}
                onOpenOptions={setOptionsReport}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Modal que abre el mapa a pantalla completa al tocar el botón de expandir. */}
      <Modal
        visible={mapExpanded}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setMapExpanded(false)}
      >
        <View style={styles.fullMapContainer}>
          <MapView
            ref={fullMapRef}
            provider={PROVIDER_DEFAULT}
            style={StyleSheet.absoluteFill}
            initialRegion={initialRegion}
            showsUserLocation={hasLocationPermission}
            showsMyLocationButton={false}
          >
            <Circle
              center={userCoords}
              radius={NEARBY_RADIUS_METERS}
              strokeWidth={2}
              strokeColor="rgba(37, 99, 235, 0.75)"
              fillColor="rgba(37, 99, 235, 0.14)"
            />

            {!hasLocationPermission && (
              <Marker coordinate={userCoords} title="Tu ubicación">
                <View style={styles.userDotOuter}>
                  <View style={styles.userDotInner} />
                </View>
              </Marker>
            )}
            {renderPetMarkers(filteredReports)}
          </MapView>

          <View style={[styles.fullMapTopBar, { top: expandedTopPadding }]}>
            <TouchableOpacity
              style={styles.fullMapCircleBtn}
              onPress={() => setMapExpanded(false)}
              activeOpacity={0.85}
            >
              <Ionicons name="close" size={24} color="#3D3425" />
            </TouchableOpacity>

            <View style={styles.fullMapStatusPill}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: activeLostNearbyCount > 0 ? '#E53935' : '#8C8275' },
                ]}
              />
              <Text style={styles.mapBadgeText}>
                {activeLostNearbyCount > 0
                  ? `${activeLostNearbyCount} en tu zona • ${filteredReports.length} en total`
                  : `${filteredReports.length} reportes en general`}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.fullMapCircleBtn}
              onPress={() => handleCenterOnUser(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="locate-outline" size={22} color="#3D3425" />
            </TouchableOpacity>
          </View>

          <View style={[styles.fullMapBottomBar, { bottom: expandedBottomPadding }]}>
            <TouchableOpacity
              style={styles.fullMapReportBtn}
              onPress={() => {
                setMapExpanded(false);
                setTimeout(handleOpenCreateReport, 280);
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="add" size={20} color="#FFF8DF" />
              <Text style={styles.reportTopText}>Reportar mascota perdida</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Menú deslizable de los 3 puntos para que el dueño marque encontrado, edite o borre su reporte. */}
      <BottomSheet
        visible={optionsReport !== null}
        onClose={() => setOptionsReport(null)}
        title={optionsReport ? `Opciones de ${optionsReport.petName}` : 'Opciones'}
      >
        {optionsReport?.status !== 'found' && (
          <TouchableOpacity style={styles.optionRow} onPress={handleMarkAsFound} activeOpacity={0.75}>
            <View style={[styles.optionIconCircle, { backgroundColor: '#E8F5E9' }]}>
              <Ionicons name="checkmark-circle-outline" size={22} color="#2E7D32" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.optionTitle, { color: '#2E7D32' }]}>Marcar como encontrado</Text>
              <Text style={styles.optionSub}>Cambia a verde y se elimina automáticamente en 24 h</Text>
            </View>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.optionRow} onPress={handleEditSelectedReport} activeOpacity={0.75}>
          <View style={styles.optionIconCircle}>
            <Ionicons name="create-outline" size={21} color="#3D3425" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.optionTitle}>Editar información</Text>
            <Text style={styles.optionSub}>Modifica foto, señas, teléfono o punto en el mapa</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.optionRow} onPress={handleDeleteSelectedReport} activeOpacity={0.75}>
          <View style={[styles.optionIconCircle, { backgroundColor: '#FFEBEE' }]}>
            <Ionicons name="trash-outline" size={21} color="#E53935" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.optionTitle, { color: '#E53935' }]}>Eliminar reporte</Text>
            <Text style={styles.optionSub}>Quita esta publicación del mapa y la lista ahora mismo</Text>
          </View>
        </TouchableOpacity>
      </BottomSheet>

      {/* Formulario reutilizable que sirve tanto para crear un reporte nuevo como para editar uno existente. */}
      <ReportLostPetSheet
        visible={reportSheetVisible}
        userCoords={userCoords}
        editingReport={editingReport}
        onClose={() => {
          setReportSheetVisible(false);
          setEditingReport(null);
        }}
        onSubmit={handleSubmitReport}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Contenedor principal y márgenes del scroll (deja espacio abajo para que la barra flotante no tape nada).
  safeArea: {
    flex: 1,
    backgroundColor: '#FFF8DF',
  },
  scrollContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 110,
  },
  header: {
    marginBottom: 16,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#3D3425',
  },
  subtitle: {
    fontSize: 14,
    color: '#6E6252',
    marginTop: 2,
  },
  // Fila superior donde van la caja del buscador y el botón oscuro de "Reportar".
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 46,
    borderWidth: 1,
    borderColor: '#E8DFCE',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#3D3425',
  },
  reportTopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3D3425',
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
    gap: 4,
  },
  reportTopText: {
    color: '#FFF8DF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  // Píldoras de filtro horizontal (Todos, Perros, Gatos y Recientes).
  filtersScroll: {
    marginBottom: 16,
  },
  filterChip: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    marginRight: 8,
    height: 36,
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: '#3D3425',
    borderColor: '#3D3425',
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6E6252',
  },
  filterTextActive: {
    color: '#FFF8DF',
  },
  // Contenedor del mapa pequeño, su etiqueta de estado abajo a la izquierda y el botón de expandir a la derecha.
  mapCard: {
    height: 225,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    position: 'relative',
  },
  map: {
    width: '100%',
    height: '100%',
  },
  mapBadge: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  mapBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3D3425',
  },
  expandMapBtn: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8DFCE',
  },
  // Punto azul de respaldo para el usuario y pines circulares de cada mascota (rojo perdido / verde encontrado).
  userDotOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(59, 130, 246, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userDotInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#2563EB',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  customPinOuter: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2.5,
    borderColor: '#E53935',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  customPinOuterFound: {
    borderColor: '#2E7D32',
  },
  customPinImage: {
    width: '100%',
    height: '100%',
  },
  customPinFallback: {
    width: '100%',
    height: '100%',
    backgroundColor: '#E53935',
    justifyContent: 'center',
    alignItems: 'center',
  },
  customPinFallbackFound: {
    backgroundColor: '#2E7D32',
  },
  // Encabezados de lista, tarjeta vacía cuando no hay alertas en 200 m y bloque de "Reportes en general".
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#3D3425',
  },
  sectionCount: {
    fontSize: 13,
    color: '#8C8275',
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 26,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8DFCE',
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#3D3425',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#6E6252',
    textAlign: 'center',
    lineHeight: 19,
  },
  outOfRangeSection: {
    marginTop: 22,
  },
  outOfRangeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  outOfRangeTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#3D3425',
  },
  // Controles flotantes del modal del mapa expandido a pantalla completa.
  fullMapContainer: {
    flex: 1,
    backgroundColor: '#E8DFCE',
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
  fullMapStatusPill: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 5,
  },
  fullMapBottomBar: {
    position: 'absolute',
    left: 20,
    right: 20,
  },
  fullMapReportBtn: {
    backgroundColor: '#3D3425',
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  // Filas táctiles del menú deslizable de los 3 puntos (Encontrado, Editar y Eliminar).
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  optionIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#3D3425',
  },
  optionSub: {
    fontSize: 12,
    color: '#6E6252',
    marginTop: 2,
  },
});