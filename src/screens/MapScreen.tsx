// src/screens/MapScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  Alert,
  Linking,
  StatusBar,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  orderBy,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { BottomSheet } from '../components/shared/BottomSheet';
import { OsmMapView, OsmMarker } from '../components/shared/OsmMapView';
import { LostPetCard, LostPetReport, getDistanceKm } from '../components/map/LostPetCard';
import { ReportLostPetSheet, NewLostPetPayload } from '../components/map/ReportLostPetSheet';

const NEARBY_RADIUS_METERS = 200;
const NEARBY_RADIUS_KM = NEARBY_RADIUS_METERS / 1000;
const RECENT_MAX_MS = 5 * 24 * 60 * 60 * 1000;
const FOUND_TTL_MS = 24 * 60 * 60 * 1000;

const DEFAULT_COORDS = {
  latitude: 26.314,
  longitude: -98.834,
};

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const currentUserId = auth.currentUser?.uid || 'local-user-1';

  const [activeFilter, setActiveFilter] = useState<'Todos' | 'Perros' | 'Gatos' | 'Recientes'>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [reports, setReports] = useState<LostPetReport[]>([]);

  const [reportSheetVisible, setReportSheetVisible] = useState(false);
  const [editingReport, setEditingReport] = useState<LostPetReport | null>(null);
  const [optionsReport, setOptionsReport] = useState<LostPetReport | null>(null);
  const [mapExpanded, setMapExpanded] = useState(false);

  const [userCoords, setUserCoords] = useState(DEFAULT_COORDS);
  const [mapCenter, setMapCenter] = useState(DEFAULT_COORDS);

  // Carga los reportes de mascotas perdidas en tiempo real desde Firestore.
  useEffect(() => {
    const q = query(collection(db, 'lost_pets'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: LostPetReport[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId || '',
            createdAt: typeof d.createdAt === 'number' ? d.createdAt : Date.now(),
            status: d.status === 'found' ? 'found' : 'lost',
            foundAt: d.foundAt || undefined,
            petName: d.petName || 'Mascota',
            species: d.species || 'Perros',
            breed: d.breed || '',
            details: d.details || '',
            zone: d.zone || '',
            phone: d.phone || '',
            imageUrl: d.imageUrl || undefined,
            timeAgo: d.timeAgo || 'Reciente',
            latitude: typeof d.latitude === 'number' ? d.latitude : DEFAULT_COORDS.latitude,
            longitude: typeof d.longitude === 'number' ? d.longitude : DEFAULT_COORDS.longitude,
          };
        });
        setReports(list);
      },
      (err) => console.warn('Error cargando reportes:', err)
    );
    return () => unsub();
  }, []);

  // Pide permiso de GPS y centra el mapa en la ubicación del usuario.
  useEffect(() => {
    let active = true;

    const loadUserLocation = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;

        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        if (active) {
          const nextCoords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          setUserCoords(nextCoords);
          setMapCenter(nextCoords);
        }
      } catch {
        // Mantiene las coordenadas por defecto si no hay GPS.
      }
    };

    loadUserLocation();
    return () => {
      active = false;
    };
  }, []);

  // Limpia reportes marcados como "Encontrado" tras 24 horas.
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

  const handleCenterOnUser = () => {
    setMapCenter({ ...userCoords });
  };

  const handleFocusPetOnMap = (report: { latitude: number; longitude: number }) => {
    setMapCenter({ latitude: report.latitude, longitude: report.longitude });
  };

  const handleOpenCreateReport = () => {
    setEditingReport(null);
    setReportSheetVisible(true);
  };

  const handleSubmitReport = async (payload: NewLostPetPayload) => {
    try {
      if (editingReport) {
        if (editingReport.ownerId !== currentUserId) return;
        await updateDoc(doc(db, 'lost_pets', editingReport.id), {
          petName: payload.petName,
          species: payload.species,
          breed: payload.breed,
          details: payload.details,
          zone: payload.zone,
          phone: payload.phone,
          imageUrl: payload.imageUrl || null,
          latitude: payload.latitude,
          longitude: payload.longitude,
        });
        setEditingReport(null);
        return;
      }

      await addDoc(collection(db, 'lost_pets'), {
        ownerId: currentUserId,
        createdAt: Date.now(),
        status: 'lost',
        petName: payload.petName,
        species: payload.species,
        breed: payload.breed,
        details: payload.details,
        zone: payload.zone,
        phone: payload.phone,
        imageUrl: payload.imageUrl || null,
        timeAgo: 'Hace un momento',
        latitude: payload.latitude,
        longitude: payload.longitude,
      });

      handleFocusPetOnMap({ latitude: payload.latitude, longitude: payload.longitude });
    } catch {
      Alert.alert('Error', 'No se pudo guardar el reporte. Intenta de nuevo.');
    }
  };

  const handleEditSelectedReport = () => {
    if (!optionsReport || optionsReport.ownerId !== currentUserId) return;
    const target = optionsReport;
    setOptionsReport(null);
    setTimeout(() => {
      setEditingReport(target);
      setReportSheetVisible(true);
    }, 280);
  };

  const handleMarkAsFound = async () => {
    if (!optionsReport || optionsReport.ownerId !== currentUserId) return;
    const targetId = optionsReport.id;
    setOptionsReport(null);
    try {
      await updateDoc(doc(db, 'lost_pets', targetId), {
        status: 'found',
        foundAt: Date.now(),
      });
    } catch {
      Alert.alert('Error', 'No se pudo actualizar el estado del reporte.');
    }
  };

  const handleDeleteSelectedReport = () => {
    if (!optionsReport || optionsReport.ownerId !== currentUserId) return;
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
          onPress: async () => {
            try {
              await deleteDoc(doc(db, 'lost_pets', target.id));
            } catch {
              Alert.alert('Error', 'No se pudo eliminar el reporte.');
            }
          },
        },
      ]
    );
  };

  const handleContactWhatsApp = (report: LostPetReport) => {
    const message = encodeURIComponent(
      `Hola, vi tu reporte en PetFind sobre ${report.petName} (${report.breed}) en ${report.zone}.`
    );
    const url = `https://wa.me/52${report.phone}?text=${message}`;
    Linking.openURL(url).catch(() => {
      Alert.alert('No se pudo abrir WhatsApp', `Puedes marcar o escribir al: ${report.phone}`);
    });
  };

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

    const qText = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !qText ||
      item.petName.toLowerCase().includes(qText) ||
      item.zone.toLowerCase().includes(qText) ||
      item.breed.toLowerCase().includes(qText) ||
      item.details.toLowerCase().includes(qText);

    return matchesCategory && matchesSearch;
  });

  const nearbyReports = filteredReports.filter(
    (r) => getDistanceKm(userCoords.latitude, userCoords.longitude, r.latitude, r.longitude) <= NEARBY_RADIUS_KM
  );
  const generalReports = filteredReports.filter(
    (r) => getDistanceKm(userCoords.latitude, userCoords.longitude, r.latitude, r.longitude) > NEARBY_RADIUS_KM
  );

  const activeLostNearbyCount = nearbyReports.filter((r) => r.status === 'lost').length;

  // Convierte al usuario y a las mascotas filtradas en marcadores para OpenStreetMap.
  const mapMarkers: OsmMarker[] = [
    {
      id: 'user-location',
      latitude: userCoords.latitude,
      longitude: userCoords.longitude,
      title: 'Tu ubicación',
      color: '#2563EB',
    },
    ...filteredReports.map((report) => {
      const isFound = report.status === 'found';
      return {
        id: report.id,
        latitude: report.latitude,
        longitude: report.longitude,
        title: `${report.petName} (${isFound ? 'Encontrado' : 'Perdido'})`,
        description: `${report.breed} • ${report.zone}`,
        color: isFound ? '#2E7D32' : '#E53935',
      };
    }),
  ];

  const expandedTopPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 16);
  const expandedBottomPadding = Math.max(insets.bottom, 20);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle="dark-content"/> 

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Mascotas Perdidas</Text>
          <Text style={styles.subtitle}>Reportes activos en tu comunidad</Text>
        </View>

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

        <View style={styles.mapCard}>
          <OsmMapView
            center={mapCenter}
            zoom={15}
            markers={mapMarkers}
            circle={{
              latitude: userCoords.latitude,
              longitude: userCoords.longitude,
              radius: NEARBY_RADIUS_METERS,
            }}
            style={styles.map}
          />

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
              isOwner={report.ownerId === currentUserId}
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
                isOwner={report.ownerId === currentUserId}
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

      <Modal
        visible={mapExpanded}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setMapExpanded(false)}
      >
        <View style={styles.fullMapContainer}>
          <OsmMapView
            center={mapCenter}
            zoom={15}
            markers={mapMarkers}
            circle={{
              latitude: userCoords.latitude,
              longitude: userCoords.longitude,
              radius: NEARBY_RADIUS_METERS,
            }}
            style={StyleSheet.absoluteFill}
          />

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
              onPress={handleCenterOnUser}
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