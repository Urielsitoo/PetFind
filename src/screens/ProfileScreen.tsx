// src/screens/ProfileScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  StatusBar,
  Dimensions,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { doc, onSnapshot, setDoc, collection, query, where } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { BottomSheet } from '../components/shared/BottomSheet';
import { MediaGalleryModal, pickImageNative } from '../components/shared/PhotoPickerField';
import { EditProfileSheet, ProfileData } from '../components/profile/EditProfileSheet';
import {
  ProfileQrModal,
  CreateHighlightSheet,
  HighlightViewerModal,
  HighlightItem,
} from '../components/profile/ProfileExtrasModals';

const { width } = Dimensions.get('window');
const GRID_ITEM_SIZE = (width - 4) / 3;

interface ProfileScreenProps {
  onLogout?: () => void;
}

interface UserPost {
  id: string;
  imageUrl: string;
}

// Estructura ligera de cada mascota sincronizada desde Mi Compañero
interface ProfilePetItem {
  id: string;
  name: string;
  species: string;
  breed: string;
  age: string;
  customPhotoUri?: string;
  appliedVaccines?: any[];
}

export default function ProfileScreen({ onLogout }: ProfileScreenProps) {
  // Datos principales del perfil del usuario
  const [profile, setProfile] = useState<ProfileData>({
    fullName: auth.currentUser?.displayName || 'Usuario PetFind',
    username: 'usuario_petfind',
    bio: 'Amante de los animales y parte de la comunidad PetFind.',
    location: '',
  });
  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  // Estados de pestañas, publicaciones, mascotas y privacidad
  const [activeTab, setActiveTab] = useState<'posts' | 'pets'>('posts');
  const [userPosts, setUserPosts] = useState<UserPost[]>([]);
  const [userPets, setUserPets] = useState<ProfilePetItem[]>([]);
  const [followersCount, setFollowersCount] = useState(0);
  const [petsCount, setPetsCount] = useState(0);
  const [isPetsPrivate, setIsPetsPrivate] = useState(false);
  const [highlights, setHighlights] = useState<HighlightItem[]>([]);

  // Estados de modales y hojas inferiores
  const [menuVisible, setMenuVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [avatarSheetVisible, setAvatarSheetVisible] = useState(false);
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const [createHighlightVisible, setCreateHighlightVisible] = useState(false);
  const [activeHighlight, setActiveHighlight] = useState<HighlightItem | null>(null);

  // Sincroniza en tiempo real el perfil, mascotas, privacidad y publicaciones desde Firestore
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const unsubUser = onSnapshot(doc(db, 'users', uid), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setProfile({
          fullName: data.fullName || auth.currentUser?.displayName || 'Usuario PetFind',
          username: data.username || 'usuario_petfind',
          bio: data.bio ?? 'Amante de los animales y parte de la comunidad PetFind.',
          location: data.location || '',
        });
        setAvatarUri(data.avatarUri || null);
        setFollowersCount(data.followersCount || 0);
        const listPets = Array.isArray(data.pets) ? data.pets : [];
        setUserPets(listPets);
        setPetsCount(typeof data.petsCount === 'number' ? data.petsCount : listPets.length);
        setIsPetsPrivate(Boolean(data.isPetsPrivate));
      }
    });

    const postsQuery = query(collection(db, 'posts'), where('uid', '==', uid));
    const unsubPosts = onSnapshot(postsQuery, (snap) => {
      const list: UserPost[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d.imageUrl) {
          list.push({ id: docSnap.id, imageUrl: d.imageUrl });
        }
      });
      setUserPosts(list);
    });

    return () => {
      unsubUser();
      unsubPosts();
    };
  }, []);

  // Guarda cambios parciales del perfil en Firestore
  const syncUserField = async (fields: Record<string, any>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      await setDoc(doc(db, 'users', uid), fields, { merge: true });
    } catch (e) {
      console.warn('Error actualizando perfil en Firestore:', e);
    }
  };

  const handleSaveProfile = (updated: ProfileData) => {
    setProfile(updated);
    syncUserField({
      fullName: updated.fullName,
      username: updated.username,
      bio: updated.bio,
      location: updated.location,
    });
  };

  const handleUpdateAvatar = (uri: string | null) => {
    setAvatarUri(uri);
    syncUserField({ avatarUri: uri });
  };

  const handleOpenEditProfile = (fromMenu = false) => {
    if (fromMenu) {
      setMenuVisible(false);
      setTimeout(() => setEditModalVisible(true), 280);
    } else {
      setEditModalVisible(true);
    }
  };

  const handleOpenQrModal = (fromMenu = false) => {
    if (fromMenu) {
      setMenuVisible(false);
      setTimeout(() => setQrModalVisible(true), 280);
    } else {
      setQrModalVisible(true);
    }
  };

  const handleTakeAvatarPhoto = () => {
    setAvatarSheetVisible(false);
    setTimeout(async () => {
      const uri = await pickImageNative('camera', [1, 1]);
      if (uri) handleUpdateAvatar(uri);
    }, 280);
  };

  const handleOpenAvatarGallery = () => {
    setAvatarSheetVisible(false);
    setTimeout(() => setGalleryVisible(true), 280);
  };

  const handleAddHighlight = (item: HighlightItem) => {
    setHighlights((prev) => [item, ...prev]);
  };

  const handleDeleteHighlight = (id: string) => {
    setHighlights((prev) => prev.filter((item) => item.id !== id));
  };

  const handleLogoutConfirm = () => {
    setMenuVisible(false);
    Alert.alert('Cerrar sesión', '¿Seguro que deseas salir de tu cuenta?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Cerrar sesión',
        style: 'destructive',
        onPress: () => {
          if (onLogout) onLogout();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle="dark-content" />

      {/* Barra superior con nombre de usuario, QR y menú */}
      <View style={styles.topBar}>
        <Text style={styles.usernameTitle} numberOfLines={1}>
          @{profile.username}
        </Text>

        <View style={styles.topRightRow}>
          <TouchableOpacity
            style={styles.topIconBtn}
            onPress={() => handleOpenQrModal(false)}
            activeOpacity={0.7}
          >
            <Ionicons name="qr-code-outline" size={23} color="#3D3425" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.topIconBtn}
            onPress={() => setMenuVisible(true)}
            activeOpacity={0.7}
          >
            <Ionicons name="menu-outline" size={28} color="#3D3425" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Cabecera del perfil: foto, estadísticas, biografía y destacadas */}
        <View style={styles.profileHeaderSection}>
          <View style={styles.avatarStatsRow}>
            <TouchableOpacity
              style={styles.avatarWrapper}
              onPress={() => setAvatarSheetVisible(true)}
              activeOpacity={0.85}
            >
              <View style={styles.avatarCircle}>
                {Boolean(avatarUri) ? (
                  <Image source={{ uri: avatarUri! }} style={styles.avatarImage} resizeMode="cover" />
                ) : (
                  <Ionicons name="person" size={38} color="#8C8275" />
                )}
              </View>
              <View style={styles.cameraMiniBadge}>
                <Ionicons name="camera" size={13} color="#FFFFFF" />
              </View>
            </TouchableOpacity>

            <View style={styles.statsContainer}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{userPosts.length}</Text>
                <Text style={styles.statLabel}>Publicaciones</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{followersCount}</Text>
                <Text style={styles.statLabel}>Seguidores</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{petsCount}</Text>
                <Text style={styles.statLabel}>Mascotas</Text>
              </View>
            </View>
          </View>

          <View style={styles.bioSection}>
            <Text style={styles.fullName}>{profile.fullName}</Text>
            {profile.bio.length > 0 && <Text style={styles.bioText}>{profile.bio}</Text>}
            {profile.location.length > 0 && (
              <View style={styles.locationRow}>
                <Ionicons name="location-outline" size={14} color="#6E6252" />
                <Text style={styles.locationText}>{profile.location}</Text>
              </View>
            )}
          </View>

          <View style={styles.actionButtonsRow}>
            <TouchableOpacity
              style={styles.editButton}
              onPress={() => handleOpenEditProfile(false)}
              activeOpacity={0.8}
            >
              <Text style={styles.editButtonText}>Editar perfil</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.shareButton}
              onPress={() => handleOpenQrModal(false)}
              activeOpacity={0.8}
            >
              <Text style={styles.shareButtonText}>Compartir perfil</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.highlightsList}
          >
            <TouchableOpacity
              style={styles.highlightItem}
              onPress={() => setCreateHighlightVisible(true)}
              activeOpacity={0.8}
            >
              <View style={styles.highlightAddCircle}>
                <Ionicons name="add" size={28} color="#3D3425" />
              </View>
              <Text style={styles.highlightTitle} numberOfLines={1}>
                Nueva
              </Text>
            </TouchableOpacity>

            {highlights.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.highlightItem}
                onPress={() => setActiveHighlight(item)}
                activeOpacity={0.85}
              >
                <View style={styles.highlightRing}>
                  <Image
                    source={{ uri: item.imageUri }}
                    style={styles.highlightImage}
                    resizeMode="cover"
                  />
                </View>
                <Text style={styles.highlightTitle} numberOfLines={1}>
                  {item.title}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Pestañas de Publicaciones y Mascotas */}
        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'posts' && styles.tabButtonActive]}
            onPress={() => setActiveTab('posts')}
            activeOpacity={0.7}
          >
            <Ionicons
              name={activeTab === 'posts' ? 'grid' : 'grid-outline'}
              size={22}
              color={activeTab === 'posts' ? '#3D3425' : '#8C8275'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'pets' && styles.tabButtonActive]}
            onPress={() => setActiveTab('pets')}
            activeOpacity={0.7}
          >
            <View style={styles.petsTabInner}>
              <Ionicons
                name={activeTab === 'pets' ? 'paw' : 'paw-outline'}
                size={22}
                color={activeTab === 'pets' ? '#3D3425' : '#8C8275'}
              />
              {isPetsPrivate && (
                <Ionicons
                  name="lock-closed"
                  size={12}
                  color={activeTab === 'pets' ? '#3D3425' : '#8C8275'}
                />
              )}
            </View>
          </TouchableOpacity>
        </View>

        {/* Contenido según la pestaña seleccionada */}
        {activeTab === 'posts' ? (
          userPosts.length === 0 ? (
            <View style={styles.emptyGridContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="camera-outline" size={28} color="#3D3425" />
              </View>
              <Text style={styles.emptyTitle}>Aún no tienes publicaciones</Text>
              <Text style={styles.emptySubtitle}>
                Las fotos que compartas en PetFind aparecerán organizadas aquí en tu perfil.
              </Text>
            </View>
          ) : (
            <View style={styles.gridContainer}>
              {userPosts.map((item) => (
                <TouchableOpacity key={item.id} style={styles.gridItem} activeOpacity={0.85}>
                  <Image source={{ uri: item.imageUrl }} style={styles.gridImage} resizeMode="cover" />
                </TouchableOpacity>
              ))}
            </View>
          )
        ) : isPetsPrivate ? (
          // Vista cuando la privacidad está activada desde Mi Compañero
          <View style={styles.emptyGridContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="lock-closed-outline" size={28} color="#3D3425" />
            </View>
            <Text style={styles.emptyTitle}>Mascotas en privado</Text>
            <Text style={styles.emptySubtitle}>
              Tienes activada la opción "Ocultar mis mascotas" en Mi Compañero. Otros usuarios no pueden ver tu lista de mascotas.
            </Text>
          </View>
        ) : userPets.length === 0 ? (
          // Vista cuando es público pero todavía no se han registrado mascotas
          <View style={styles.emptyGridContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="paw-outline" size={28} color="#3D3425" />
            </View>
            <Text style={styles.emptyTitle}>Tus compañeros registrados</Text>
            <Text style={styles.emptySubtitle}>
              Las mascotas que registres en la pestaña "Mi Compañero" aparecerán aquí automáticamente.
            </Text>
          </View>
        ) : (
          // Lista real de mascotas registradas (vista tal como la ven otros usuarios)
          <View style={styles.petsListContainer}>
            <Text style={styles.petsSectionHeading}>Tus compañeros registrados</Text>
            {userPets.map((pet) => (
              <View key={pet.id} style={styles.petRowCard}>
                {pet.customPhotoUri ? (
                  <Image
                    source={{ uri: pet.customPhotoUri }}
                    style={styles.petRowAvatar}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.petRowAvatarFallback}>
                    <Ionicons name="paw" size={24} color="#3D3425" />
                  </View>
                )}

                <View style={{ flex: 1 }}>
                  <Text style={styles.petRowName}>{pet.name}</Text>
                  <Text style={styles.petRowMeta}>
                    {pet.species} • {pet.breed} • {pet.age}
                  </Text>
                </View>

                <View style={styles.petVaccinePill}>
                  <Ionicons name="shield-checkmark-outline" size={14} color="#2E7D32" />
                  <Text style={styles.petVaccinePillText}>
                    {pet.appliedVaccines?.length || 0} vac.
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Menú lateral de cuenta (sin el interruptor duplicado de privacidad) */}
      <BottomSheet
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        title="Opciones de cuenta"
      >
        <TouchableOpacity
          style={styles.menuOption}
          onPress={() => handleOpenEditProfile(true)}
          activeOpacity={0.75}
        >
          <View style={styles.menuOptionIcon}>
            <Ionicons name="create-outline" size={20} color="#3D3425" />
          </View>
          <Text style={styles.menuOptionText}>Editar perfil</Text>
          <Ionicons name="chevron-forward" size={18} color="#8C8275" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuOption}
          onPress={() => handleOpenQrModal(true)}
          activeOpacity={0.75}
        >
          <View style={styles.menuOptionIcon}>
            <Ionicons name="qr-code-outline" size={20} color="#3D3425" />
          </View>
          <Text style={styles.menuOptionText}>Código QR y compartir</Text>
          <Ionicons name="chevron-forward" size={18} color="#8C8275" />
        </TouchableOpacity>

        <View style={styles.menuDivider} />

        <TouchableOpacity
          style={styles.menuOption}
          onPress={handleLogoutConfirm}
          activeOpacity={0.75}
        >
          <View style={[styles.menuOptionIcon, { backgroundColor: '#FFEBEE' }]}>
            <Ionicons name="log-out-outline" size={20} color="#E53935" />
          </View>
          <Text style={[styles.menuOptionText, { color: '#E53935' }]}>Cerrar sesión</Text>
        </TouchableOpacity>
      </BottomSheet>

      {/* Opciones para cambiar foto de perfil */}
      <BottomSheet
        visible={avatarSheetVisible}
        onClose={() => setAvatarSheetVisible(false)}
        title="Foto de perfil"
      >
        <TouchableOpacity
          style={styles.menuOption}
          onPress={handleOpenAvatarGallery}
          activeOpacity={0.75}
        >
          <View style={styles.menuOptionIcon}>
            <Ionicons name="images-outline" size={20} color="#3D3425" />
          </View>
          <Text style={styles.menuOptionText}>Elegir de la galería</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuOption}
          onPress={handleTakeAvatarPhoto}
          activeOpacity={0.75}
        >
          <View style={styles.menuOptionIcon}>
            <Ionicons name="camera-outline" size={20} color="#3D3425" />
          </View>
          <Text style={styles.menuOptionText}>Tomar foto con la cámara</Text>
        </TouchableOpacity>

        {Boolean(avatarUri) && (
          <TouchableOpacity
            style={styles.menuOption}
            onPress={() => {
              handleUpdateAvatar(null);
              setAvatarSheetVisible(false);
            }}
            activeOpacity={0.75}
          >
            <View style={[styles.menuOptionIcon, { backgroundColor: '#FFEBEE' }]}>
              <Ionicons name="trash-outline" size={20} color="#E53935" />
            </View>
            <Text style={[styles.menuOptionText, { color: '#E53935' }]}>Quitar foto actual</Text>
          </TouchableOpacity>
        )}
      </BottomSheet>

      <MediaGalleryModal
        visible={galleryVisible}
        title="Foto de perfil"
        onClose={() => setGalleryVisible(false)}
        onPhotoSelected={(uri) => {
          setGalleryVisible(false);
          handleUpdateAvatar(uri);
        }}
      />

      <EditProfileSheet
        visible={editModalVisible}
        initialData={profile}
        onClose={() => setEditModalVisible(false)}
        onSave={handleSaveProfile}
      />

      <ProfileQrModal
        visible={qrModalVisible}
        fullName={profile.fullName}
        username={profile.username}
        avatarUri={avatarUri}
        onClose={() => setQrModalVisible(false)}
      />

      <CreateHighlightSheet
        visible={createHighlightVisible}
        onClose={() => setCreateHighlightVisible(false)}
        onCreate={handleAddHighlight}
      />

      <HighlightViewerModal
        highlight={activeHighlight}
        username={profile.username}
        onClose={() => setActiveHighlight(null)}
        onDelete={handleDeleteHighlight}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    height: 52,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EFECE6',
  },
  usernameTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: '#3D3425',
  },
  topRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topIconBtn: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    flex: 1,
    backgroundColor: '#FFF8DF',
  },
  scrollContent: {
    paddingBottom: 110,
  },
  profileHeaderSection: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
  },
  avatarStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: 20,
  },
  avatarCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#F5EFE0',
    borderWidth: 2,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  cameraMiniBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#3D3425',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsContainer: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: '#3D3425',
  },
  statLabel: {
    fontSize: 12,
    color: '#6E6252',
    marginTop: 2,
  },
  bioSection: {
    marginBottom: 14,
  },
  fullName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#3D3425',
  },
  bioText: {
    fontSize: 13,
    color: '#3D3425',
    lineHeight: 19,
    marginTop: 4,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  locationText: {
    fontSize: 12,
    color: '#6E6252',
    fontWeight: '500',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  editButton: {
    flex: 1,
    height: 38,
    backgroundColor: '#3D3425',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  editButtonText: {
    color: '#FFF8DF',
    fontSize: 13,
    fontWeight: '700',
  },
  shareButton: {
    flex: 1,
    height: 38,
    backgroundColor: '#F5EFE0',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shareButtonText: {
    color: '#3D3425',
    fontSize: 13,
    fontWeight: '700',
  },
  highlightsList: {
    paddingTop: 16,
    paddingBottom: 2,
    gap: 14,
  },
  highlightItem: {
    alignItems: 'center',
    width: 68,
  },
  highlightAddCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 1.5,
    borderColor: '#D6CBB8',
    borderStyle: 'dashed',
    backgroundColor: '#FFFDF7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 5,
  },
  highlightRing: {
    width: 62,
    height: 62,
    borderRadius: 31,
    padding: 3,
    borderWidth: 1.5,
    borderColor: '#C2A649',
    backgroundColor: '#FFFFFF',
    marginBottom: 5,
    overflow: 'hidden',
  },
  highlightImage: {
    width: '100%',
    height: '100%',
    borderRadius: 28,
  },
  highlightTitle: {
    fontSize: 11.5,
    color: '#3D3425',
    fontWeight: '500',
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#EFECE6',
  },
  tabButton: {
    flex: 1,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabButtonActive: {
    borderBottomColor: '#3D3425',
  },
  petsTabInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  petsListContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 10,
  },
  petsSectionHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3D3425',
    marginBottom: 2,
  },
  petRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    padding: 12,
    gap: 12,
  },
  petRowAvatar: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: '#F5EFE0',
  },
  petRowAvatarFallback: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  petRowName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#3D3425',
  },
  petRowMeta: {
    fontSize: 12.5,
    color: '#6E6252',
    marginTop: 2,
  },
  petVaccinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 4,
  },
  petVaccinePillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2E7D32',
  },
  emptyGridContainer: {
    alignItems: 'center',
    paddingVertical: 42,
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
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
    gap: 2,
  },
  gridItem: {
    width: GRID_ITEM_SIZE,
    height: GRID_ITEM_SIZE,
    backgroundColor: '#E8DFCE',
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  menuOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  menuOptionIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  menuOptionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#3D3425',
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#EFECE6',
    marginVertical: 6,
  },
}); 