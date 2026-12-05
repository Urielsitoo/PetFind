// src/components/adoption/AdoptionPetCard.tsx
import React from 'react'; // librería base para construir el componente
import { View, Text, Image, TouchableOpacity, StyleSheet, Dimensions } from 'react-native'; // elementos de interfaz y dimensiones de pantalla
import { Ionicons } from '@expo/vector-icons'; // iconos vectoriales

const { width } = Dimensions.get('window'); // lee el ancho del teléfono para calcular 2 columnas exactas
const cardWidth = (width - 52) / 2; // resta márgenes laterales (40px) y espacio central (12px)

// Categorías válidas para clasificar y filtrar cada mascota en adopción
export type PetCategory = 'Cachorros' | 'Adultos' | 'Urgentes';

// Estructura de datos de una mascota en adopción (lista para conectarse a Firestore)
export interface AdoptionPet {
  id: string;
  name: string;
  age: string;
  gender: 'Macho' | 'Hembra';
  category: PetCategory;
  description: string;
  phone: string;
  image?: string;
}

interface AdoptionPetCardProps {
  pet: AdoptionPet;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onPressProfile: (pet: AdoptionPet) => void;
}

export const AdoptionPetCard = ({
  pet,
  isFavorite,
  onToggleFavorite,
  onPressProfile,
}: AdoptionPetCardProps) => {
  const isUrgent = pet.category === 'Urgentes'; // resalta en rojo suave las adopciones urgentes

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPressProfile(pet)}
      activeOpacity={0.9}
    >
      {/* Contenedor superior con foto 4:3, etiqueta de categoría y botón de favorito */}
      <View style={styles.imageContainer}>
        {Boolean(pet.image) ? (
          <Image source={{ uri: pet.image }} style={styles.petImage} resizeMode="cover" />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Ionicons name="paw-outline" size={34} color="#8C8275" />
          </View>
        )}

        {/* Etiqueta de categoría (Urgentes resalta en rojo para mayor visibilidad) */}
        <View style={[styles.categoryBadge, isUrgent && styles.categoryBadgeUrgent]}>
          <Text style={styles.categoryBadgeText}>{pet.category}</Text>
        </View>

        {/* Botón flotante para marcar o desmarcar como favorito */}
        <TouchableOpacity
          style={styles.favoriteButton}
          onPress={() => onToggleFavorite(pet.id)}
          activeOpacity={0.8}
        >
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={17}
            color={isFavorite ? '#E53935' : '#3D3425'}
          />
        </TouchableOpacity>
      </View>

      {/* Información resumida y acceso al perfil completo */}
      <View style={styles.cardContent}>
        <Text style={styles.petName} numberOfLines={1}>
          {pet.name}
        </Text>
        <Text style={styles.petDetails} numberOfLines={1}>
          {pet.age} · {pet.gender}
        </Text>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => onPressProfile(pet)}
          activeOpacity={0.85}
        >
          <Text style={styles.actionButtonText}>Ver Perfil</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    width: cardWidth,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    marginBottom: 14,
  },
  imageContainer: {
    width: '100%',
    aspectRatio: 4 / 3, // misma proporción que PhotoPickerField para no deformar ni recortar de más
    backgroundColor: '#F5EFE0',
    position: 'relative',
  },
  petImage: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  categoryBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(61, 52, 37, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  categoryBadgeUrgent: {
    backgroundColor: '#E53935',
  },
  categoryBadgeText: {
    color: '#FFF8DF',
    fontSize: 10,
    fontWeight: '700',
  },
  favoriteButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#FFFFFF',
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  cardContent: {
    padding: 12,
  },
  petName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#3D3425',
  },
  petDetails: {
    fontSize: 12,
    color: '#8C8275',
    marginTop: 2,
    marginBottom: 10,
  },
  actionButton: {
    backgroundColor: '#3D3425',
    borderRadius: 10,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#FFF8DF',
    fontSize: 13,
    fontWeight: 'bold',
  },
});