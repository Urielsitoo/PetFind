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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { pickImageNative } from '../shared/PhotoPickerField';
import { OsmMapView } from '../shared/OsmMapView';

interface LocationOption {
  id: string;
  name: string;
  subtitle?: string;
  latitude: number;
  longitude: number;
  distanceKm?: number;
}

interface CreatePostSheetProps {
  visible: boolean;
  onClose: () => void;
  onPublish: (data: {
    caption: string;
    imageUri: string | null;
    location: string;
    latitude?: number;
    longitude?: number;
  }) => void;
}

const calcDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const CreatePostSheet = ({ visible, onClose, onPublish }: CreatePostSheetProps) => {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 16);
  const bottomPadding = Math.max(insets.bottom, 16);

  const [step, setStep] = useState<'compose' | 'locations' | 'fullMap'>('compose');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<LocationOption | null>(null);
  const [discardVisible, setDiscardVisible] = useState(false);

  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationQuery, setLocationQuery] = useState('');
  const [nearbyPlaces, setNearbyPlaces] = useState<LocationOption[]>([]);
  const [searchResults, setSearchResults] = useState<LocationOption[]>([]);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [previewPlace, setPreviewPlace] = useState<LocationOption | null>(null);

  const previewPanY = useRef(new Animated.Value(0)).current;

  const closePreviewCard = () => {
    setPreviewPlace(null);
    previewPanY.setValue(0);
  };

  const previewPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => g.dy > 4,
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) previewPanY.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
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

  useEffect(() => {
    if (visible) {
      setStep('compose');
      setDiscardVisible(false);
      closePreviewCard();
    }
  }, [visible]);

  useEffect(() => {
    const query = locationQuery.trim();
    if (step !== 'locations' || query.length < 2) {
      setSearchResults([]);
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setLoadingLocation(true);
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=7&accept-language=es&q=${encodeURIComponent(query)}`;
        const response = await fetch(url, {
          headers: { 'User-Agent': 'PetFindApp/1.0' },
        });
        const data = await response.json();

        if (!active) return;

        if (Array.isArray(data) && data.length > 0) {
          const parsed: LocationOption[] = data.map((item: any, idx: number) => {
            const lat = parseFloat(item.lat);
            const lon = parseFloat(item.lon);
            const parts = String(item.display_name || '')
              .split(',')
              .map((s: string) => s.trim())
              .filter(Boolean);

            const mainName = item.name || parts[0] || query;
            const subAddress = parts.slice(1, 4).join(', ');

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
      clearTimeout(timer);
    };
  }, [locationQuery, step, userCoords]);

  const resetAndClose = () => {
    Keyboard.dismiss();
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

  const handleBackPress = () => {
    if (step === 'fullMap') {
      setStep('locations');
      return;
    }
    if (step === 'locations') {
      closePreviewCard();
      setStep('compose');
      return;
    }

    if (imageUri || caption.trim().length > 0 || selectedLocation) {
      Keyboard.dismiss();
      setDiscardVisible(true);
    } else {
      resetAndClose();
    }
  };

  const handlePickPhoto = async (source: 'gallery' | 'camera') => {
    const uri = await pickImageNative(source, [4, 3]);
    if (uri) setImageUri(uri);
  };

  const handleOpenLocations = async () => {
    Keyboard.dismiss();
    setStep('locations');
    closePreviewCard();
    setLoadingLocation(true);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLoadingLocation(false);
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = pos.coords;
      setUserCoords({ latitude, longitude });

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
      // El buscador sigue disponible aunque falle el GPS.
    } finally {
      setLoadingLocation(false);
    }
  };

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
      // Mantiene las coordenadas aunque no resuelva la calle.
    }
  };

  const handleConfirmLocation = () => {
    if (!previewPlace) return;
    setSelectedLocation(previewPlace);
    closePreviewCard();
    setStep('compose');
  };

  const handlePublish = () => {
    if (!caption.trim() && !imageUri) {
      Alert.alert('Publicación vacía', 'Agrega una foto o escribe una descripción antes de compartir.');
      return;
    }

    onPublish({
      caption: caption.trim(),
      imageUri,
      location: selectedLocation ? selectedLocation.name : '',
      latitude: selectedLocation?.latitude,
      longitude: selectedLocation?.longitude,
    });
    resetAndClose();
  };

  const isSearching = locationQuery.trim().length >= 2;
  const visibleList = isSearching ? searchResults : nearbyPlaces;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={handleBackPress}
    >
      <View style={[styles.screen, step !== 'fullMap' && { paddingTop: topPadding }]}>
        {step === 'compose' && (
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.topBar}>
              <TouchableOpacity
                style={styles.circleBackBtn}
                onPress={handleBackPress}
                activeOpacity={0.75}
              >
                <Ionicons name="chevron-back" size={24} color="#3D3425" />
              </TouchableOpacity>
              <Text style={styles.topBarTitle}>Nueva publicación</Text>
              <View style={{ width: 40 }} />
            </View>

            <ScrollView
              style={styles.composeScroll}
              contentContainerStyle={{ paddingBottom: 30 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.photoStage}>
                {Boolean(imageUri) ? (
                  <View style={styles.photoPreviewCard}>
                    <Image source={{ uri: imageUri! }} style={styles.photoPreviewImg} resizeMode="cover" />
                    <TouchableOpacity
                      style={styles.changePhotoPill}
                      onPress={() => handlePickPhoto('gallery')}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="images-outline" size={14} color="#FFFFFF" />
                      <Text style={styles.changePhotoText}>Cambiar</Text>
                    </TouchableOpacity>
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
                    <View style={styles.emptyPhotoIconCircle}>
                      <Ionicons name="paw-outline" size={30} color="#8C7A5B" />
                    </View>
                    <Text style={styles.emptyPhotoTitle}>Agrega una foto de tu mascota</Text>
                    <View style={styles.photoPillsRow}>
                      <TouchableOpacity
                        style={styles.photoSourceBtn}
                        onPress={() => handlePickPhoto('gallery')}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="images-outline" size={18} color="#FFF8DF" />
                        <Text style={styles.photoSourceBtnText}>Galería</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.photoSourceBtnSecondary}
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

              <TextInput
                style={styles.captionInput}
                placeholder="Agrega una descripción..."
                placeholderTextColor="#9A8E7D"
                multiline
                value={caption}
                onChangeText={setCaption}
              />

              <View style={styles.divider} />

              <TouchableOpacity
                style={styles.optionRow}
                onPress={handleOpenLocations}
                activeOpacity={0.75}
              >
                <View style={styles.optionIconWrap}>
                  <Ionicons name="location-outline" size={22} color="#3D3425" />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.optionTitle}>
                    {selectedLocation ? selectedLocation.name : 'Agregar ubicación'}
                  </Text>
                  {Boolean(selectedLocation?.subtitle) && (
                    <Text style={styles.optionSub} numberOfLines={1}>
                      {selectedLocation?.subtitle}
                    </Text>
                  )}
                </View>

                {selectedLocation ? (
                  <TouchableOpacity
                    onPress={() => setSelectedLocation(null)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="close" size={20} color="#8C8275" />
                  </TouchableOpacity>
                ) : (
                  <Ionicons name="chevron-forward" size={20} color="#8C8275" />
                )}
              </TouchableOpacity>

              <Text style={styles.locationFootnote}>
                Las personas con las que compartes este contenido pueden ver la ubicación que etiquetas y visualizarla en el mapa.
              </Text>
            </ScrollView>

            <View style={[styles.bottomFooter, { paddingBottom: bottomPadding }]}>
              <TouchableOpacity
                style={styles.shareButton}
                onPress={handlePublish}
                activeOpacity={0.85}
              >
                <Text style={styles.shareButtonText}>Compartir</Text>
              </TouchableOpacity>
            </View>

            {discardVisible && (
              <View style={styles.discardOverlay}>
                <TouchableOpacity
                  style={StyleSheet.absoluteFill}
                  activeOpacity={1}
                  onPress={() => setDiscardVisible(false)}
                />
                <View style={[styles.discardSheet, { paddingBottom: bottomPadding + 6 }]}>
                  <Text style={styles.discardMessage}>
                    Si sales ahora, se descartarán los cambios de tu publicación.
                  </Text>
                  <TouchableOpacity
                    style={styles.discardDangerBtn}
                    onPress={resetAndClose}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.discardDangerText}>Descartar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.discardCancelBtn}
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
          <View style={{ flex: 1 }}>
            <View style={styles.topBar}>
              <TouchableOpacity
                style={styles.circleBackBtn}
                onPress={() => {
                  setLocationQuery('');
                  handleOpenLocations();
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
                  setStep('compose');
                }}
                activeOpacity={0.75}
              >
                <Ionicons name="close" size={22} color="#3D3425" />
              </TouchableOpacity>
            </View>

            <View style={styles.locIntro}>
              <Text style={styles.locIntroTitle}>Elige una ubicación para etiquetar</Text>
              <Text style={styles.locIntroSub}>
                Busca cualquier ciudad, parque o colonia y ajusta el punto exacto en el mapa.
              </Text>
            </View>

            <View style={styles.locSearchBox}>
              <Ionicons name="search-outline" size={18} color="#8C8275" />
              <TextInput
                style={styles.locSearchInput}
                placeholder="Buscar ciudad, colonia o lugar..."
                placeholderTextColor="#9A8E7D"
                value={locationQuery}
                onChangeText={setLocationQuery}
                returnKeyType="search"
              />
              {loadingLocation ? (
                <ActivityIndicator size="small" color="#3D3425" />
              ) : locationQuery.length > 0 ? (
                <TouchableOpacity onPress={() => setLocationQuery('')} activeOpacity={0.7}>
                  <Ionicons name="close-circle" size={18} color="#A09382" />
                </TouchableOpacity>
              ) : null}
            </View>

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40 }}
              keyboardShouldPersistTaps="handled"
            >
              {visibleList.length > 0 && (
                <Text style={styles.listSectionLabel}>
                  {isSearching ? 'Resultados de búsqueda' : 'Cerca de ti'}
                </Text>
              )}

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

              {visibleList.map((place) => {
                const isSelected = previewPlace
                  ? previewPlace.id === place.id
                  : selectedLocation?.name === place.name;

                return (
                  <TouchableOpacity
                    key={place.id}
                    style={styles.placeRow}
                    onPress={() => {
                      Keyboard.dismiss();
                      previewPanY.setValue(0);
                      setPreviewPlace(place);
                    }}
                    activeOpacity={0.75}
                  >
                    <View style={styles.placePinCircle}>
                      <Ionicons name="location-outline" size={18} color="#3D3425" />
                    </View>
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
                    {place.distanceKm !== undefined && place.distanceKm > 0 && !isSelected && (
                      <Text style={styles.placeKmBadge}>
                        {place.distanceKm < 1 ? '<1 km' : `${Math.round(place.distanceKm)} km`}
                      </Text>
                    )}
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={22} color="#3D3425" />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {previewPlace && (
              <View style={styles.previewOverlay}>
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

                  <View style={styles.previewMapBox}>
                    <OsmMapView
                      center={{
                        latitude: previewPlace.latitude,
                        longitude: previewPlace.longitude,
                      }}
                      zoom={15}
                      markers={[
                        {
                          id: 'preview-pin',
                          latitude: previewPlace.latitude,
                          longitude: previewPlace.longitude,
                          title: previewPlace.name,
                          color: '#3D3425',
                          draggable: true,
                        },
                      ]}
                      onMapPress={handleAdjustPreviewPin}
                      onMarkerDragEnd={handleAdjustPreviewPin}
                      style={{ flex: 1 }}
                    />

                    <View style={styles.dragHintPill} pointerEvents="none">
                      <Ionicons name="move-outline" size={12} color="#3D3425" />
                      <Text style={styles.dragHintText}>Toca o arrastra el pin</Text>
                    </View>

                    <TouchableOpacity
                      style={styles.expandMapBtn}
                      onPress={() => setStep('fullMap')}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="expand-outline" size={19} color="#3D3425" />
                    </TouchableOpacity>
                  </View>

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
          <View style={styles.fullMapScreen}>
            <OsmMapView
              center={{
                latitude: previewPlace.latitude,
                longitude: previewPlace.longitude,
              }}
              zoom={15}
              markers={[
                {
                  id: 'full-preview-pin',
                  latitude: previewPlace.latitude,
                  longitude: previewPlace.longitude,
                  title: previewPlace.name,
                  color: '#3D3425',
                  draggable: true,
                },
              ]}
              onMapPress={handleAdjustPreviewPin}
              onMarkerDragEnd={handleAdjustPreviewPin}
              style={{ flex: 1 }}
            />

            <View style={[styles.fullMapTopBar, { top: topPadding }]}>
              <TouchableOpacity
                style={styles.fullMapCircleBtn}
                onPress={() => setStep('locations')}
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
  screen: {
    flex: 1,
    backgroundColor: '#FFF8DF',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  circleBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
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
  photoStage: {
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 16,
  },
  photoPreviewCard: {
    width: '86%',
    aspectRatio: 4 / 3,
    borderRadius: 18,
    overflow: 'hidden',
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
  changePhotoPill: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(61, 52, 37, 0.82)',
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
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  photoSourceBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#3D3425',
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
    backgroundColor: '#F5EFE0',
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
  captionInput: {
    minHeight: 82,
    fontSize: 15,
    color: '#3D3425',
    textAlignVertical: 'top',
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
  discardOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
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
    backgroundColor: '#FFEBEE',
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
    textTransform: 'uppercase',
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
  previewOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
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
    shadowOffset: { width: 0, height: -5 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 14,
  },
  previewHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E0D7C6',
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
    height: 230,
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