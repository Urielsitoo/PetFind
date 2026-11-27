// src/components/home/PostLocationMapModal.tsx
import React, { useRef } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { PostItem } from './PostCard';

interface PostLocationMapModalProps {
  visible: boolean;
  post: PostItem | null;
  onClose: () => void;
  onPressAuthor: (post: PostItem) => void;
}

// Coordenadas de respaldo en Camargo, Tamps. si alguna publicación antigua no trae latitud/longitud.
const FALLBACK_COORDS = {
  latitude: 26.314,
  longitude: -98.834,
};

export const PostLocationMapModal = ({
  visible,
  post,
  onClose,
  onPressAuthor,
}: PostLocationMapModalProps) => {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView | null>(null);

  if (!post) return null;

  const targetCoords = {
    latitude: post.latitude ?? FALLBACK_COORDS.latitude,
    longitude: post.longitude ?? FALLBACK_COORDS.longitude,
  };

  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 16);
  const bottomPadding = Math.max(insets.bottom, 18);

  // Vuelve a centrar la cámara del mapa sobre el pin de la publicación al tocar el botón de mira.
  const handleCenterOnPost = () => {
    mapRef.current?.animateToRegion(
      {
        ...targetCoords,
        latitudeDelta: 0.012,
        longitudeDelta: 0.012,
      },
      450
    );
  };

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.container}>
        {/* Mapa interactivo a pantalla completa centrado en la ubicación etiquetada en la publicación. */}
        <MapView
          ref={mapRef}
          provider={PROVIDER_DEFAULT}
          style={StyleSheet.absoluteFill}
          initialRegion={{
            ...targetCoords,
            latitudeDelta: 0.014,
            longitudeDelta: 0.014,
          }}
        >
          <Marker coordinate={targetCoords}>
            {/* Pin circular estilo Instagram: foto de la publicación con insignia de ubicación y etiqueta debajo. */}
            <View style={styles.pinWrapper}>
              <View style={styles.pinCircleOuter}>
                {Boolean(post.imageUrl) ? (
                  <Image source={{ uri: post.imageUrl }} style={styles.pinImage} resizeMode="cover" />
                ) : (
                  <View style={styles.pinFallback}>
                    <Ionicons name="paw" size={26} color="#FFF8DF" />
                  </View>
                )}

                <View style={styles.pinMiniBadge}>
                  <Ionicons name="location" size={12} color="#FFFFFF" />
                </View>
              </View>

              <View style={styles.pinLabelCard}>
                <Text style={styles.pinLocationTitle} numberOfLines={1}>
                  {post.location || 'Ubicación'}
                </Text>
                <Text style={styles.pinAuthorSub} numberOfLines={1}>
                  @{post.username}
                </Text>
              </View>
            </View>
          </Marker>
        </MapView>

        {/* Barra superior flotante: botón < para regresar, píldora con el nombre del lugar y botón para centrar. */}
        <View style={[styles.topBar, { top: topPadding }]}>
          <TouchableOpacity style={styles.circleBtn} onPress={onClose} activeOpacity={0.85}>
            <Ionicons name="chevron-back" size={24} color="#3D3425" />
          </TouchableOpacity>

          <View style={styles.locationPill}>
            <Ionicons name="location" size={15} color="#3D3425" />
            <Text style={styles.locationPillText} numberOfLines={1}>
              {post.location || 'Ubicación de la publicación'}
            </Text>
          </View>

          <TouchableOpacity style={styles.circleBtn} onPress={handleCenterOnPost} activeOpacity={0.85}>
            <Ionicons name="locate-outline" size={22} color="#3D3425" />
          </TouchableOpacity>
        </View>

        {/* Tarjeta flotante inferior con un resumen limpio de la publicación y acceso rápido al perfil del autor. */}
        <View style={[styles.bottomCardWrapper, { bottom: bottomPadding }]}>
          <TouchableOpacity
            style={styles.bottomCard}
            onPress={() => {
              onClose();
              setTimeout(() => onPressAuthor(post), 260);
            }}
            activeOpacity={0.9}
          >
            {Boolean(post.imageUrl) ? (
              <Image source={{ uri: post.imageUrl }} style={styles.bottomThumb} resizeMode="cover" />
            ) : (
              <View style={styles.bottomThumbFallback}>
                <Ionicons name="paw-outline" size={22} color="#3D3425" />
              </View>
            )}

            <View style={{ flex: 1 }}>
              <Text style={styles.bottomUser} numberOfLines={1}>
                @{post.username}
              </Text>
              <Text style={styles.bottomCaption} numberOfLines={2}>
                {post.content || `Publicado en ${post.location}`}
              </Text>
            </View>

            <View style={styles.viewProfilePill}>
              <Text style={styles.viewProfileText}>Ver perfil</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E8DFCE',
  },
  // Pin circular personalizado con la foto de la publicación y su etiqueta oscura debajo.
  pinWrapper: {
    alignItems: 'center',
  },
  pinCircleOuter: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 3.5,
    borderColor: '#FFFFFF',
    backgroundColor: '#3D3425',
    position: 'relative',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 8,
  },
  pinImage: {
    width: '100%',
    height: '100%',
    borderRadius: 31,
  },
  pinFallback: {
    flex: 1,
    borderRadius: 31,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#3D3425',
  },
  pinMiniBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#3D3425',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pinLabelCard: {
    marginTop: 6,
    backgroundColor: 'rgba(61, 52, 37, 0.94)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    alignItems: 'center',
    maxWidth: 190,
  },
  pinLocationTitle: {
    color: '#FFF8DF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  pinAuthorSub: {
    color: '#E8DFCE',
    fontSize: 11,
    marginTop: 1,
  },
  // Controles flotantes de la parte superior (regresar, nombre del lugar y centrar).
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 6,
  },
  locationPill: {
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
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 6,
  },
  locationPillText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3D3425',
  },
  // Tarjeta inferior en tono blanco/crema con miniatura de la foto y acceso al autor.
  bottomCardWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
  },
  bottomCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 8,
  },
  bottomThumb: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: '#F5EFE0',
  },
  bottomThumbFallback: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomUser: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3D3425',
  },
  bottomCaption: {
    fontSize: 12,
    color: '#6E6252',
    marginTop: 2,
    lineHeight: 16,
  },
  viewProfilePill: {
    backgroundColor: '#3D3425',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  viewProfileText: {
    color: '#FFF8DF',
    fontSize: 12,
    fontWeight: '700',
  },
});