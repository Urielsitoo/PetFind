// src/components/adoption/PetDetailSheet.tsx
import React from 'react';
import { View, Text, Image, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '../shared/BottomSheet';
import { AdoptionPet } from './AdoptionPetCard';

type AdoptionPetItem = AdoptionPet & { ownerId?: string };

interface PetDetailSheetProps {
  pet: AdoptionPetItem | null;
  isFavorite: boolean;
  isOwner?: boolean; // true solo si el usuario autenticado creó esta publicación
  onClose: () => void;
  onToggleFavorite: (id: string) => void;
  onContactWhatsApp: (pet: AdoptionPet) => void;
  onDelete?: (pet: AdoptionPetItem) => void;
}

export const PetDetailSheet = ({
  pet,
  isFavorite,
  isOwner = false,
  onClose,
  onToggleFavorite,
  onContactWhatsApp,
  onDelete,
}: PetDetailSheetProps) => {
  return (
    <BottomSheet visible={pet !== null} onClose={onClose} title={pet?.name || 'Perfil'}>
      {pet && (
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Fotografía grande 4:3 o marcador de huella si no tiene foto */}
          {Boolean(pet.image) ? (
            <Image source={{ uri: pet.image }} style={styles.detailImage} resizeMode="cover" />
          ) : (
            <View style={styles.detailImagePlaceholder}>
              <Ionicons name="paw-outline" size={44} color="#8C8275" />
            </View>
          )}

          {/* Etiquetas rápidas de edad, sexo y categoría */}
          <View style={styles.metaRow}>
            <View style={styles.metaPill}>
              <Ionicons name="calendar-outline" size={14} color="#3D3425" />
              <Text style={styles.metaPillText}>{pet.age}</Text>
            </View>

            <View style={styles.metaPill}>
              <Ionicons
                name={pet.gender === 'Macho' ? 'male-outline' : 'female-outline'}
                size={14}
                color="#3D3425"
              />
              <Text style={styles.metaPillText}>{pet.gender}</Text>
            </View>

            <View
              style={[
                styles.metaPill,
                pet.category === 'Urgentes' && styles.metaPillUrgent,
              ]}
            >
              <Text
                style={[
                  styles.metaPillText,
                  pet.category === 'Urgentes' && { color: '#FFFFFF' },
                ]}
              >
                {pet.category}
              </Text>
            </View>
          </View>

          {/* Descripción escrita por el responsable */}
          <Text style={styles.sectionLabel}>Sobre {pet.name}</Text>
          <Text style={styles.description}>{pet.description}</Text>

          {/* Fila de acciones: favorito y contacto directo por WhatsApp */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.favBtn}
              onPress={() => onToggleFavorite(pet.id)}
              activeOpacity={0.8}
            >
              <Ionicons
                name={isFavorite ? 'heart' : 'heart-outline'}
                size={22}
                color={isFavorite ? '#E53935' : '#3D3425'}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.whatsappButton}
              onPress={() => onContactWhatsApp(pet)}
              activeOpacity={0.85}
            >
              <Ionicons name="logo-whatsapp" size={19} color="#FFF8DF" />
              <Text style={styles.whatsappButtonText}>Contactar por WhatsApp</Text>
            </TouchableOpacity>
          </View>

          {/* Botón de eliminar visible únicamente para el dueño de la publicación */}
          {isOwner && onDelete && (
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => onDelete(pet)}
              activeOpacity={0.8}
            >
              <Ionicons name="trash-outline" size={18} color="#E53935" />
              <Text style={styles.deleteButtonText}>Eliminar publicación</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      )}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  detailImage: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 16,
    backgroundColor: '#E8DFCE',
    marginBottom: 14,
  },
  detailImagePlaceholder: {
    width: '100%',
    height: 160,
    borderRadius: 16,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F5EFE0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  metaPillUrgent: {
    backgroundColor: '#E53935',
  },
  metaPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3D3425',
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#8C8275',
    marginBottom: 4,
  },
  description: {
    fontSize: 14,
    color: '#3D3425',
    lineHeight: 21,
    marginBottom: 18,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  favBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F5EFE0',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  whatsappButton: {
    flex: 1,
    backgroundColor: '#3D3425',
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  whatsappButtonText: {
    color: '#FFF8DF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  deleteButton: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFEBEE',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  deleteButtonText: {
    color: '#E53935',
    fontSize: 14,
    fontWeight: '700',
  },
});