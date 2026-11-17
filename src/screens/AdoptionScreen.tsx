import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');
const cardWidth = (width - 52) / 2; // Cálculo para cuadrícula de 2 columnas

export default function AdoptionScreen() {
  const [activeFilter, setActiveFilter] = useState('Todos');
  const [favorites, setFavorites] = useState<{ [key: string]: boolean }>({});

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Datos de prueba para las mascotas en adopción
  const pets = [
    {
      id: '1',
      name: 'Max',
      age: '2 años',
      gender: 'Macho',
      image: 'https://images.unsplash.com/photo-1552053831-71594a27632d?q=80&w=500&auto=format&fit=crop',
    },
    {
      id: '2',
      name: 'Luna',
      age: '8 meses',
      gender: 'Hembra',
      image: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?q=80&w=500&auto=format&fit=crop',
    },
    {
      id: '3',
      name: 'Toby',
      age: '4 meses',
      gender: 'Macho',
      image: 'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?q=80&w=500&auto=format&fit=crop',
    },
    {
      id: '4',
      name: 'Mía',
      age: '1 año',
      gender: 'Hembra',
      image: 'https://images.unsplash.com/photo-1573865526739-10659fec78a5?q=80&w=500&auto=format&fit=crop',
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        
        {/* Encabezado */}
        <View style={styles.header}>
          <Text style={styles.title}>Centro de Adopción</Text>
          <Text style={styles.subtitle}>Encuentra a tu nuevo compañero</Text>
        </View>

        {/* Banner Promocional */}
        <View style={styles.bannerCard}>
          <Text style={styles.bannerTitle}>Adopta, no compres 🐾</Text>
          <Text style={styles.bannerSubtitle}>Un hogar para ellos. Amor para siempre.</Text>
        </View>

        {/* Filtros por categoría */}
        <View style={styles.filtersRow}>
          {[
            { label: 'Cachorros', icon: 'paw-outline' },
            { label: 'Adultos', icon: 'heart-outline' },
            { label: 'Urgentes', icon: 'time-outline' },
          ].map((item) => (
            <TouchableOpacity
              key={item.label}
              style={[
                styles.filterChip,
                activeFilter === item.label && styles.filterChipActive,
              ]}
              onPress={() => setActiveFilter(item.label)}
            >
              <Ionicons
                name={item.icon as any}
                size={16}
                color={activeFilter === item.label ? '#FFFFFF' : '#3D3425'}
              />
              <Text
                style={[
                  styles.filterText,
                  activeFilter === item.label && styles.filterTextActive,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Encabezado de la lista */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Esperando un hogar</Text>
          <Text style={styles.sectionCount}>4 compañeros</Text>
        </View>

        {/* Cuadrícula (Grid de 2 columnas) */}
        <View style={styles.gridContainer}>
          {pets.map((pet) => (
            <View key={pet.id} style={styles.card}>
              <View style={styles.imageContainer}>
                <Image source={{ uri: pet.image }} style={styles.petImage} resizeMode="cover" />
                <TouchableOpacity
                  style={styles.favoriteButton}
                  onPress={() => toggleFavorite(pet.id)}
                >
                  <Ionicons
                    name={favorites[pet.id] ? 'heart' : 'heart-outline'}
                    size={18}
                    color={favorites[pet.id] ? '#E53935' : '#3D3425'}
                  />
                </TouchableOpacity>
              </View>

              <View style={styles.cardContent}>
                <Text style={styles.petName}>{pet.name}</Text>
                <Text style={styles.petDetails}>
                  {pet.age} · {pet.gender}
                </Text>

                <TouchableOpacity style={styles.actionButton}>
                  <Text style={styles.actionButtonText}>Ver Perfil</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF8DF', // Fondo crema oficial
  },
  scrollContainer: {
    padding: 20,
    paddingBottom: 30,
  },
  header: {
    marginTop: 10,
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
  bannerCard: {
    backgroundColor: '#C2A649', // Tono caqui
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#C2A649',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  bannerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  bannerSubtitle: {
    fontSize: 13,
    color: '#FFF8DF',
  },
  filtersRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
    gap: 8,
  },
  filterChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 42,
    borderRadius: 20,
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
    color: '#FFFFFF',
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
    fontWeight: '500',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: {
    width: cardWidth,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    marginBottom: 16,
  },
  imageContainer: {
    height: 120,
    width: '100%',
    backgroundColor: '#E8DFCE',
    position: 'relative',
  },
  petImage: {
    width: '100%',
    height: '100%',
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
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