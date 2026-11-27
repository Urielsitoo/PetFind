// src/screens/ProfileScreen.tsx
import React, { useState } from 'react';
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
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context'; // protege márgenes superiores en iOS y Android
import { Ionicons } from '@expo/vector-icons'; // iconos vectoriales
import { BottomSheet } from '../components/shared/BottomSheet'; // ventanas deslizables de menú y foto
import { MediaGalleryModal, pickImageNative } from '../components/shared/PhotoPickerField'; // cámara y galería
import { EditProfileSheet, ProfileData } from '../components/profile/EditProfileSheet'; // editor de datos del perfil
import {
  ProfileQrModal,
  CreateHighlightSheet,
  HighlightViewerModal,
  HighlightItem,
} from '../components/profile/ProfileExtrasModals'; // pantalla QR y flujo de historias destacadas

// Calcula el tamaño exacto de cada cuadro para la cuadrícula de 3 columnas estilo Instagram.
const { width } = Dimensions.get('window');
const GRID_ITEM_SIZE = (width - 4) / 3;

interface ProfileScreenProps {
  onLogout?: () => void; // regresa a LoginScreen al cerrar sesión
}

interface UserPost {
  id: string;
  imageUrl: string;
}

export default function ProfileScreen({ onLogout }: ProfileScreenProps) {
  // Datos principales del perfil; se sincronizarán con Firestore en la fase de Firebase.
  const [profile, setProfile] = useState<ProfileData>({
    fullName: 'Usuario PetFind',
    username: 'usuario_petfind',
    bio: 'Amante de los animales y parte de la comunidad PetFind.',
    location: 'Camargo, Tamps.',
  });
  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  // Contadores y listas del perfil: pestaña activa (Publicaciones o Mascotas), destacadas y privacidad.
  const [activeTab, setActiveTab] = useState<'posts' | 'pets'>('posts');
  const [userPosts] = useState<UserPost[]>([]);
  const [followersCount] = useState(0);
  const [petsCount] = useState(0);
  const [isPetsPrivate, setIsPetsPrivate] = useState(false); // controla si otros usuarios pueden ver tus mascotas
  const [highlights, setHighlights] = useState<HighlightItem[]>([]); // historias destacadas guardadas en el perfil

  // Controladores de menús y modales secundarios del perfil.
  const [menuVisible, setMenuVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [avatarSheetVisible, setAvatarSheetVisible] = useState(false);
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const [createHighlightVisible, setCreateHighlightVisible] = useState(false);
  const [activeHighlight, setActiveHighlight] = useState<HighlightItem | null>(null);

  // Abre el editor de perfil; si viene desde el menú espera 280 ms para no encimar Modals en iOS.
  const handleOpenEditProfile = (fromMenu = false) => {
    if (fromMenu) {
      setMenuVisible(false);
      setTimeout(() => setEditModalVisible(true), 280);
    } else {
      setEditModalVisible(true);
    }
  };

  // Abre la pantalla de Código QR para compartir el perfil (también respeta la pausa si viene del menú).
  const handleOpenQrModal = (fromMenu = false) => {
    if (fromMenu) {
      setMenuVisible(false);
      setTimeout(() => setQrModalVisible(true), 280);
    } else {
      setQrModalVisible(true);
    }
  };

  // Abre la cámara nativa para tomar la foto de perfil con recorte cuadrado 1:1.
  const handleTakeAvatarPhoto = () => {
    setAvatarSheetVisible(false);
    setTimeout(async () => {
      const uri = await pickImageNative('camera', [1, 1]);
      if (uri) setAvatarUri(uri);
    }, 280);
  };

  // Abre la cuadrícula de galería para elegir una foto de perfil.
  const handleOpenAvatarGallery = () => {
    setAvatarSheetVisible(false);
    setTimeout(() => setGalleryVisible(true), 280);
  };

  // Agrega una historia destacada nueva al principio del carrusel del perfil.
  const handleAddHighlight = (item: HighlightItem) => {
    setHighlights((prev) => [item, ...prev]);
  };

  // Elimina una historia destacada por su identificador único.
  const handleDeleteHighlight = (id: string) => {
    setHighlights((prev) => prev.filter((item) => item.id !== id));
  };

  // Pide confirmación antes de cerrar sesión y ejecuta onLogout para volver al LoginScreen.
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
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Barra superior estilo Instagram: @usuario a la izquierda y botón QR + menú a la derecha. */}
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
        {/* Cabecera blanca del perfil: foto editable, 3 contadores, bio, botones y carrusel de Destacadas. */}
        <View style={styles.profileHeaderSection}>
          <View style={styles.avatarStatsRow}>
            {/* Avatar circular tocable para cambiar o quitar la foto de perfil. */}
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

            {/* Contadores oficiales: Publicaciones, Seguidores y Mascotas. */}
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

          {/* Nombre visible, biografía y ciudad del usuario. */}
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

          {/* Fila de botones principales: Editar perfil y Compartir perfil (abre tarjeta con QR). */}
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

          {/* Carrusel horizontal de Historias destacadas estilo Instagram (+ Nueva y tus destacadas). */}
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

        {/* Selector de pestañas limpio (sin Guardados): Publicaciones y Mascotas. */}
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
              {/* Candadito discreto cuando el usuario activó privacidad en sus mascotas. */}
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

        {/* Contenido de la pestaña activa: cuadrícula de Publicaciones o sección de Mascotas con privacidad. */}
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
        ) : (
          <View style={styles.petsTabContainer}>
            {/* Control rápido de privacidad para ocultar o mostrar tus mascotas a otros perfiles. */}
            <View style={styles.privacyCard}>
              <View style={styles.privacyIconBox}>
                <Ionicons
                  name={isPetsPrivate ? 'lock-closed-outline' : 'earth-outline'}
                  size={20}
                  color="#3D3425"
                />
              </View>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.privacyTitle}>Mascotas en privado</Text>
                <Text style={styles.privacySub}>
                  {isPetsPrivate
                    ? 'Solo tú puedes ver tus mascotas registradas.'
                    : 'Cualquier usuario que visite tu perfil puede ver tus mascotas.'}
                </Text>
              </View>
              <Switch
                value={isPetsPrivate}
                onValueChange={setIsPetsPrivate}
                trackColor={{ false: '#E0D7C6', true: '#3D3425' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.emptyGridContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="paw-outline" size={28} color="#3D3425" />
              </View>
              <Text style={styles.emptyTitle}>Tus compañeros registrados</Text>
              <Text style={styles.emptySubtitle}>
                Las mascotas que registres en la pestaña "Mi Compañero" aparecerán aquí automáticamente al conectar Firebase.
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Menú deslizable de cuenta: Editar perfil, Código QR, Privacidad de mascotas y Cerrar sesión. */}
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

        <View style={styles.menuOption}>
          <View style={styles.menuOptionIcon}>
            <Ionicons name="lock-closed-outline" size={20} color="#3D3425" />
          </View>
          <Text style={styles.menuOptionText}>Mascotas en privado</Text>
          <Switch
            value={isPetsPrivate}
            onValueChange={setIsPetsPrivate}
            trackColor={{ false: '#E0D7C6', true: '#3D3425' }}
            thumbColor="#FFFFFF"
          />
        </View>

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

      {/* Hoja para cambiar o quitar la foto de perfil. */}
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
              setAvatarUri(null);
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

      {/* Modales reutilizables: galería, edición de perfil, Código QR y destacadas. */}
      <MediaGalleryModal
        visible={galleryVisible}
        title="Foto de perfil"
        onClose={() => setGalleryVisible(false)}
        onPhotoSelected={(uri) => {
          setGalleryVisible(false);
          setAvatarUri(uri);
        }}
      />

      <EditProfileSheet
        visible={editModalVisible}
        initialData={profile}
        onClose={() => setEditModalVisible(false)}
        onSave={setProfile}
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
  // Contenedor principal y barra superior fija con el @usuario, icono QR y menú.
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
  // Deja espacio libre abajo para que la barra flotante no tape el contenido.
  scrollContent: {
    paddingBottom: 110,
  },
  // Bloque blanco superior con avatar, 3 contadores, bio, botones y destacadas.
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
  // Carrusel horizontal de historias destacadas debajo de los botones.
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
  // Pestañas de Publicaciones y Mascotas.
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
  // Tarjeta de privacidad dentro de la pestaña Mascotas y cuadrícula de fotos.
  petsTabContainer: {
    paddingTop: 14,
  },
  privacyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  privacyIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  privacyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3D3425',
  },
  privacySub: {
    fontSize: 12,
    color: '#8C8275',
    marginTop: 2,
    lineHeight: 16,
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
  // Filas de opciones dentro de los BottomSheet de cuenta y foto de perfil.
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