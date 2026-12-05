// src/screens/AdoptionScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  collection,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  query,
  orderBy,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { AdoptionPetCard, AdoptionPet, PetCategory } from '../components/adoption/AdoptionPetCard';
import { PublishAdoptionSheet, NewAdoptionPayload } from '../components/adoption/PublishAdoptionSheet';
import { PetDetailSheet } from '../components/adoption/PetDetailSheet';

type FilterOption = 'Todos' | PetCategory | 'Favoritos';

// Extiende AdoptionPet para guardar el UID del creador sin modificar AdoptionPetCard.tsx
export type AdoptionPetWithOwner = AdoptionPet & {
  ownerId?: string;
};

export default function AdoptionScreen() {
  const currentUserId = auth.currentUser?.uid || '';

  const [activeFilter, setActiveFilter] = useState<FilterOption>('Todos');
  const [favorites, setFavorites] = useState<{ [key: string]: boolean }>({});
  const [pets, setPets] = useState<AdoptionPetWithOwner[]>([]);
  const [publishSheetVisible, setPublishSheetVisible] = useState(false);
  const [selectedPet, setSelectedPet] = useState<AdoptionPetWithOwner | null>(null);

  // Carga el catálogo de adopción en tiempo real desde Firestore
  useEffect(() => {
    const q = query(collection(db, 'adoptions'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: AdoptionPetWithOwner[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId || '',
            name: d.name || 'Mascota',
            age: d.age || '',
            gender: d.gender || 'Macho',
            category: d.category || 'Cachorros',
            description: d.description || '',
            phone: d.phone || '',
            image: d.image || undefined,
          };
        });
        setPets(list);
      },
      (err) => console.warn('Error cargando adopciones:', err)
    );

    return () => unsub();
  }, []);

  // Invierte el estado de favorito para la mascota tocada
  const toggleFavorite = (id: string) => {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Publica la mascota en Firestore guardando el UID del usuario actual como dueño
  const handlePublishPet = async (payload: NewAdoptionPayload) => {
    try {
      await addDoc(collection(db, 'adoptions'), {
        ownerId: currentUserId,
        createdAt: Date.now(),
        name: payload.name,
        age: payload.age,
        gender: payload.gender,
        category: payload.category,
        description: payload.description,
        phone: payload.phone,
        image: payload.image || null,
      });
    } catch {
      Alert.alert('Error', 'No se pudo publicar la mascota en este momento.');
    }
  };

  // Solo el usuario dueño de la publicación puede eliminarla
  const handleDeletePet = (pet: AdoptionPetWithOwner) => {
    if (!currentUserId || pet.ownerId !== currentUserId) return;

    Alert.alert(
      'Eliminar publicación',
      `¿Seguro que deseas retirar a ${pet.name} del Centro de Adopción?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              setSelectedPet(null);
              await deleteDoc(doc(db, 'adoptions', pet.id));
            } catch {
              Alert.alert('Error', 'No se pudo eliminar la publicación.');
            }
          },
        },
      ]
    );
  };

  // Abre WhatsApp directo con un mensaje prellenado para coordinar la adopción
  const handleContactWhatsApp = (pet: AdoptionPet) => {
    const message = encodeURIComponent(
      `Hola, vi a ${pet.name} en el Centro de Adopción de PetFind y me interesa darle un hogar.`
    );
    const url = `https://wa.me/52${pet.phone}?text=${message}`;
    Linking.openURL(url).catch(() => {
      Alert.alert('No se pudo abrir WhatsApp', `Puedes contactar al número: ${pet.phone}`);
    });
  };

  // Filtra la lista según la categoría activa o los favoritos marcados
  const filteredPets = pets.filter((pet) => {
    if (activeFilter === 'Todos') return true;
    if (activeFilter === 'Favoritos') return Boolean(favorites[pet.id]);
    return pet.category === activeFilter;
  });

  const filterOptions: Array<{
    label: FilterOption;
    icon: React.ComponentProps<typeof Ionicons>['name'];
  }> = [
    { label: 'Todos', icon: 'apps-outline' },
    { label: 'Cachorros', icon: 'paw-outline' },
    { label: 'Adultos', icon: 'sparkles-outline' },
    { label: 'Urgentes', icon: 'time-outline' },
    { label: 'Favoritos', icon: 'heart-outline' },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle="dark-content" />

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Encabezado principal con título y botón Publicar */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Centro de Adopción</Text>
            <Text style={styles.subtitle}>Encuentra a tu nuevo compañero</Text>
          </View>

          <TouchableOpacity
            style={styles.publishButton}
            onPress={() => setPublishSheetVisible(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={20} color="#FFF8DF" />
            <Text style={styles.publishButtonText}>Publicar</Text>
          </TouchableOpacity>
        </View>

        {/* Banner informativo en tono caqui */}
        <View style={styles.bannerCard}>
          <View style={styles.bannerTitleRow}>
            <Text style={styles.bannerTitle}>Adopta, no compres</Text>
            <Ionicons name="paw" size={20} color="#FFF8DF" />
          </View>
          <Text style={styles.bannerSubtitle}>Un hogar para ellos. Amor para siempre.</Text>
        </View>

        {/* Píldoras horizontales de filtrado por categoría y favoritos */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filtersScroll}
          contentContainerStyle={styles.filtersContent}
        >
          {filterOptions.map((item) => {
            const active = activeFilter === item.label;
            return (
              <TouchableOpacity
                key={item.label}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setActiveFilter(item.label)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={item.icon}
                  size={15}
                  color={active ? '#FFF8DF' : '#3D3425'}
                />
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Encabezado de sección con contador dinámico */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {activeFilter === 'Favoritos' ? 'Tus favoritos' : 'Esperando un hogar'}
          </Text>
          <Text style={styles.sectionCount}>
            {filteredPets.length} {filteredPets.length === 1 ? 'compañero' : 'compañeros'}
          </Text>
        </View>

        {/* Estado vacío o cuadrícula de 2 columnas */}
        {filteredPets.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons
                name={activeFilter === 'Favoritos' ? 'heart-outline' : 'paw-outline'}
                size={28}
                color="#3D3425"
              />
            </View>
            <Text style={styles.emptyTitle}>
              {activeFilter === 'Favoritos'
                ? 'Aún no tienes favoritos'
                : 'Sin mascotas en esta categoría'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {activeFilter === 'Favoritos'
                ? 'Toca el corazón en cualquier mascota para guardarla y consultarla después.'
                : 'Si buscas hogar para una mascota, toca el botón Publicar arriba a la derecha.'}
            </Text>
          </View>
        ) : (
          <View style={styles.gridContainer}>
            {filteredPets.map((pet) => (
              <AdoptionPetCard
                key={pet.id}
                pet={pet}
                isFavorite={Boolean(favorites[pet.id])}
                onToggleFavorite={toggleFavorite}
                onPressProfile={() => setSelectedPet(pet)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Formulario para publicar una mascota en adopción */}
      <PublishAdoptionSheet
        visible={publishSheetVisible}
        onClose={() => setPublishSheetVisible(false)}
        onSubmit={handlePublishPet}
      />

      {/* Perfil detallado con botón de eliminar exclusivo para el dueño */}
      <PetDetailSheet
        pet={selectedPet}
        isFavorite={selectedPet ? Boolean(favorites[selectedPet.id]) : false}
        isOwner={Boolean(selectedPet && currentUserId && selectedPet.ownerId === currentUserId)}
        onClose={() => setSelectedPet(null)}
        onToggleFavorite={toggleFavorite}
        onContactWhatsApp={handleContactWhatsApp}
        onDelete={handleDeletePet}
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  publishButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3D3425',
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 14,
    gap: 4,
  },
  publishButtonText: {
    color: '#FFF8DF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  bannerCard: {
    backgroundColor: '#C2A649',
    borderRadius: 20,
    padding: 20,
    marginBottom: 18,
    shadowColor: '#C2A649',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 3,
  },
  bannerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  bannerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  bannerSubtitle: {
    fontSize: 13,
    color: '#FFF8DF',
  },
  filtersScroll: {
    marginBottom: 18,
  },
  filtersContent: {
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    gap: 6,
  },
  filterChipActive: {
    backgroundColor: '#3D3425',
    borderColor: '#3D3425',
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3D3425',
  },
  filterTextActive: {
    color: '#FFF8DF',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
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
    paddingVertical: 30,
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
    fontSize: 16,
    fontWeight: 'bold',
    color: '#3D3425',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#6E6252',
    textAlign: 'center',
    lineHeight: 19,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
});