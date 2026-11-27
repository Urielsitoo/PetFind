// src/components/map/LostPetCard.tsx
import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Esta interfaz define los datos que guarda cada reporte, incluyendo quién lo creó (ownerId)
// para mostrarle solo a él los 3 puntos, y las fechas para controlar "Recientes" y las 24h de "Encontrado".
export interface LostPetReport {
  id: string;
  ownerId: string;
  createdAt: number;
  status: 'lost' | 'found';
  foundAt?: number;
  petName: string;
  species: 'Perros' | 'Gatos';
  breed: string;
  details: string;
  zone: string;
  phone: string;
  timeAgo: string;
  latitude: number;
  longitude: number;
  imageUrl?: string;
}

// Esta función usa la fórmula matemática de Haversine para calcular la distancia real en km
// entre la ubicación del usuario y el punto donde se perdió la mascota.
export const getDistanceKm = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
};

interface LostPetCardProps {
  report: LostPetReport;
  isOwner: boolean;
  distanceKm?: number;
  outOfRange?: boolean;
  onContact: (report: LostPetReport) => void;
  onFocusOnMap: (report: LostPetReport) => void;
  onOpenOptions: (report: LostPetReport) => void;
}

export const LostPetCard = ({
  report,
  isOwner,
  distanceKm,
  outOfRange = false,
  onContact,
  onFocusOnMap,
  onOpenOptions,
}: LostPetCardProps) => {
  const isFound = report.status === 'found';
  const hasPhoto = Boolean(report.imageUrl);

  // Si la mascota está a menos de 1 km mostramos la distancia en metros, y si no, en kilómetros.
  const distanceLabel =
    distanceKm !== undefined
      ? distanceKm < 1
        ? `A ${Math.max(50, Math.round(distanceKm * 1000))} m`
        : `A ${distanceKm.toFixed(1)} km`
      : null;

  return (
    <TouchableOpacity
      style={[styles.petCard, isFound && styles.petCardFound]}
      onPress={() => onFocusOnMap(report)}
      activeOpacity={0.92}
    >
      {/* Si el reporte trae foto usa proporción 4:3; si no trae foto se muestra el recuadro compacto de "Sin foto". */}
      <View style={hasPhoto ? styles.petImageContainerPhoto : styles.petImageContainerEmpty}>
        {hasPhoto ? (
          <Image source={{ uri: report.imageUrl }} style={styles.petImage} resizeMode="cover" />
        ) : (
          <View style={styles.noPhotoPlaceholder}>
            <View style={styles.noPhotoIconCircle}>
              <Ionicons name="paw-outline" size={28} color="#8C8275" />
            </View>
            <Text style={styles.noPhotoText}>Sin foto de mascota</Text>
          </View>
        )}

        {/* Etiqueta flotante que cambia de rojo (PERDIDO) a verde (ENCONTRADO). */}
        <View style={[styles.badgeStatus, isFound ? styles.badgeFound : styles.badgeLost]}>
          <Text style={styles.badgeStatusText}>{isFound ? 'ENCONTRADO' : 'PERDIDO'}</Text>
        </View>

        {/* Aquí van la distancia y los 3 puntos transparentes, que solo se muestran si el usuario es el dueño. */}
        <View style={styles.topRightRow}>
          {Boolean(distanceLabel) && (
            <View style={[styles.distancePill, outOfRange && styles.distancePillFar]}>
              <Ionicons name="navigate-outline" size={11} color="#FFFFFF" />
              <Text style={styles.distancePillText}>{distanceLabel}</Text>
            </View>
          )}

          {isOwner && (
            <TouchableOpacity
              style={styles.ownerDotsBtn}
              onPress={() => onOpenOptions(report)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              activeOpacity={0.65}
            >
              <Ionicons
                name="ellipsis-vertical"
                size={20}
                color={hasPhoto ? '#FFFFFF' : '#3D3425'}
                style={hasPhoto ? styles.dotsShadow : undefined}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Bloque inferior con los datos de la mascota y el botón directo a WhatsApp o el aviso verde de encontrado. */}
      <View style={styles.petInfoContainer}>
        <View style={styles.petRowHeader}>
          <Text style={styles.petName}>{report.petName}</Text>
          <Text style={styles.petTime}>{report.timeAgo}</Text>
        </View>

        <Text style={styles.breedText}>
          {report.species === 'Perros' ? 'Perro' : 'Gato'} • {report.breed}
        </Text>

        <Text style={styles.petDetails}>{report.details}</Text>

        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={15} color="#6E6252" />
          <Text style={styles.petLocation} numberOfLines={1}>
            {report.zone}
          </Text>
        </View>

        {isFound ? (
          <View style={styles.foundBanner}>
            <Ionicons name="checkmark-circle" size={18} color="#2E7D32" />
            <Text style={styles.foundBannerText}>
              Mascota encontrada • Este aviso se borrará en 24 h
            </Text>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.contactButton}
            onPress={() => onContact(report)}
            activeOpacity={0.8}
          >
            <Ionicons name="logo-whatsapp" size={17} color="#3D3425" />
            <Text style={styles.contactButtonText}>Contactar por WhatsApp</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  petCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    marginBottom: 14,
  },
  petCardFound: {
    borderColor: '#A5D6A7',
  },
  // Este bloque hace que cuando sí hay foto tenga una proporción de 4:3 para que no se recorte arriba ni abajo.
  petImageContainerPhoto: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: '#F5EFE0',
    borderBottomWidth: 1,
    borderBottomColor: '#EFECE6',
    position: 'relative',
  },
  // Este bloque se utiliza para que sea más compacto cuando no se adjuntó la fotografía.
  petImageContainerEmpty: {
    width: '100%',
    height: 150,
    backgroundColor: '#F5EFE0',
    borderBottomWidth: 1,
    borderBottomColor: '#EFECE6',
    position: 'relative',
  },
  petImage: {
    width: '100%',
    height: '100%',
  },
  noPhotoPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  noPhotoIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  noPhotoText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8C8275',
  },
  badgeStatus: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeLost: {
    backgroundColor: '#E53935',
  },
  badgeFound: {
    backgroundColor: '#2E7D32',
  },
  badgeStatusText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.4,
  },
  topRightRow: {
    position: 'absolute',
    top: 10,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  distancePill: {
    backgroundColor: 'rgba(61, 52, 37, 0.85)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  distancePillFar: {
    backgroundColor: 'rgba(110, 98, 82, 0.9)',
  },
  distancePillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  // Botón transparente de los 3 puntos con sombra ligera para que no se pierda sobre fotos claras.
  ownerDotsBtn: {
    backgroundColor: 'transparent',
    paddingHorizontal: 4,
    paddingVertical: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotsShadow: {
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  petInfoContainer: {
    padding: 14,
  },
  petRowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  petName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#3D3425',
  },
  petTime: {
    fontSize: 12,
    color: '#8C8275',
  },
  breedText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8C7A5B',
    marginBottom: 6,
  },
  petDetails: {
    fontSize: 13,
    color: '#6E6252',
    marginBottom: 8,
    lineHeight: 18,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 12,
  },
  petLocation: {
    fontSize: 13,
    color: '#6E6252',
    flexShrink: 1,
  },
  contactButton: {
    backgroundColor: '#F5EFE0',
    borderRadius: 10,
    height: 42,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E8DFCE',
  },
  contactButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#3D3425',
  },
  foundBanner: {
    backgroundColor: '#E8F5E9',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  foundBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2E7D32',
  },
});