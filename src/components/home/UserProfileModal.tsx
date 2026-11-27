// src/components/home/UserProfileModal.tsx
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Modal,
  Dimensions,
  Animated,
  PanResponder,
  Alert,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '../shared/BottomSheet';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_ITEM_SIZE = (SCREEN_WIDTH - 4) / 3;

type NotifyLevel = 'Todas' | 'Más relevantes' | 'No';

export interface VisitedUserProfile {
  username: string;
  fullName: string;
  bio: string;
  location?: string;
  avatarUri?: string;
  hasActiveStory?: boolean;
  followersCount: number;
  petsCount: number;
  isPetsPrivate?: boolean;
  posts: Array<{ id: string; imageUrl?: string }>;
}

interface UserProfileModalProps {
  visible: boolean;
  user: VisitedUserProfile | null;
  onClose: () => void;
}

export const UserProfileModal = ({ visible, user, onClose }: UserProfileModalProps) => {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 16);

  // Estados de interacción con esta cuenta: seguir, favoritos, silenciar, restringir y pestaña activa.
  const [isFollowing, setIsFollowing] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isRestricted, setIsRestricted] = useState(false);
  const [activeTab, setActiveTab] = useState<'posts' | 'pets'>('posts');

  // Controladores de los 3 menús: opciones de "Siguiendo ⌄", campanita de notificaciones y 3 puntos.
  const [followingSheetOpen, setFollowingSheetOpen] = useState(false);
  const [notifSheetOpen, setNotifSheetOpen] = useState(false);
  const [optionsSheetOpen, setOptionsSheetOpen] = useState(false);

  // Preferencias de notificaciones estilo Instagram para Publicaciones e Historias de este usuario.
  const [notifSection, setNotifSection] = useState<'main' | 'posts' | 'stories'>('main');
  const [postsNotif, setPostsNotif] = useState<NotifyLevel>('Más relevantes');
  const [storiesNotif, setStoriesNotif] = useState<NotifyLevel>('Más relevantes');

  // Animación horizontal para permitir deslizar de izquierda a derecha y regresar a Inicio.
  const slideX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      slideX.setValue(0);
      setActiveTab('posts');
      setNotifSection('main');
    }
  }, [visible, user?.username]);

  // Gesto de deslizamiento horizontal desde la izquierda para volver a Inicio sin tocar la flecha.
  const swipeBackResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dx > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
      onPanResponderMove: (_, g) => {
        if (g.dx > 0) slideX.setValue(g.dx);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dx > SCREEN_WIDTH * 0.28 || g.vx > 0.6) {
          Animated.timing(slideX, {
            toValue: SCREEN_WIDTH,
            duration: 180,
            useNativeDriver: true,
          }).start(() => {
            slideX.setValue(0);
            onClose();
          });
        } else {
          Animated.spring(slideX, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  if (!user) return null;

  const displayedFollowers = user.followersCount + (isFollowing ? 1 : 0);
  const photoPosts = user.posts.filter((p) => Boolean(p.imageUrl));

  // Al tocar el botón principal: si no lo sigues empieza a seguirlo; si ya lo sigues abre el menú de 3 opciones.
  const handleFollowPress = () => {
    if (!isFollowing) {
      setIsFollowing(true);
    } else {
      setFollowingSheetOpen(true);
    }
  };

  // Deja de seguir a la cuenta, quita favoritos y cierra la ventana de opciones.
  const handleUnfollow = () => {
    setIsFollowing(false);
    setIsFavorite(false);
    setFollowingSheetOpen(false);
  };

  // Pide confirmación antes de bloquear a un usuario desde el menú de los 3 puntos.
  const handleBlockUser = () => {
    setOptionsSheetOpen(false);
    Alert.alert(
      `¿Bloquear a @${user.username}?`,
      'No podrás ver sus publicaciones ni historias en PetFind.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Bloquear',
          style: 'destructive',
          onPress: () => onClose(),
        },
      ]
    );
  };

  const notifActive = postsNotif !== 'No' || storiesNotif !== 'No';

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View
        style={[styles.screen, { transform: [{ translateX: slideX }] }]}
        {...swipeBackResponder.panHandlers}
      >
        {/* Barra superior estilo Instagram: flecha de regreso, @usuario, campanita y 3 puntos. */}
        <View style={[styles.topBar, { paddingTop: topPadding }]}>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn} activeOpacity={0.7}>
            <Ionicons name="chevron-back" size={28} color="#3D3425" />
          </TouchableOpacity>

          <Text style={styles.topUsername} numberOfLines={1}>
            {user.username}
          </Text>

          <View style={styles.topRightActions}>
            <TouchableOpacity
              onPress={() => {
                setNotifSection('main');
                setNotifSheetOpen(true);
              }}
              style={styles.iconBtn}
              activeOpacity={0.7}
            >
              <Ionicons
                name={notifActive ? 'notifications-outline' : 'notifications-off-outline'}
                size={23}
                color="#3D3425"
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setOptionsSheetOpen(true)}
              style={styles.iconBtn}
              activeOpacity={0.7}
            >
              <Ionicons name="ellipsis-horizontal" size={23} color="#3D3425" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView style={styles.scrollBody} showsVerticalScrollIndicator={false}>
          {/* Cabecera con foto circular, nombre, 3 contadores (Publicaciones, Seguidores, Mascotas) y botón Seguir. */}
          <View style={styles.headerCard}>
            <View style={styles.avatarStatsRow}>
              <View style={[styles.avatarRing, user.hasActiveStory && styles.avatarRingActive]}>
                <View style={styles.avatarCircle}>
                  {Boolean(user.avatarUri) ? (
                    <Image source={{ uri: user.avatarUri }} style={styles.avatarImg} resizeMode="cover" />
                  ) : (
                    <Ionicons name="person" size={38} color="#8C8275" />
                  )}
                </View>
              </View>

              <View style={styles.statsColumn}>
                <Text style={styles.fullName}>{user.fullName}</Text>
                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <Text style={styles.statNumber}>{user.posts.length}</Text>
                    <Text style={styles.statLabel}>Publicaciones</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statNumber}>{displayedFollowers}</Text>
                    <Text style={styles.statLabel}>Seguidores</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statNumber}>{user.petsCount}</Text>
                    <Text style={styles.statLabel}>Mascotas</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Biografía y ciudad del usuario visitado. */}
            {user.bio.length > 0 && <Text style={styles.bioText}>{user.bio}</Text>}
            {Boolean(user.location) && (
              <View style={styles.locationRow}>
                <Ionicons name="location-outline" size={14} color="#6E6252" />
                <Text style={styles.locationText}>{user.location}</Text>
              </View>
            )}

            {/* Botón único ancho de Seguir / Siguiendo ⌄ (sin botón de Mensaje). */}
            <TouchableOpacity
              style={[styles.followBtn, isFollowing && styles.followingBtn]}
              onPress={handleFollowPress}
              activeOpacity={0.85}
            >
              <Text style={[styles.followBtnText, isFollowing && styles.followingBtnText]}>
                {isFollowing ? 'Siguiendo' : 'Seguir'}
              </Text>
              {isFollowing && <Ionicons name="chevron-down" size={16} color="#3D3425" />}
            </TouchableOpacity>
          </View>

          {/* Selector de pestañas: Publicaciones y Mascotas. */}
          <View style={styles.tabsRow}>
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'posts' && styles.tabBtnActive]}
              onPress={() => setActiveTab('posts')}
              activeOpacity={0.75}
            >
              <Ionicons
                name={activeTab === 'posts' ? 'grid' : 'grid-outline'}
                size={22}
                color={activeTab === 'posts' ? '#3D3425' : '#8C8275'}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'pets' && styles.tabBtnActive]}
              onPress={() => setActiveTab('pets')}
              activeOpacity={0.75}
            >
              <Ionicons
                name={activeTab === 'pets' ? 'paw' : 'paw-outline'}
                size={22}
                color={activeTab === 'pets' ? '#3D3425' : '#8C8275'}
              />
            </TouchableOpacity>
          </View>

          {/* Contenido de la pestaña activa: cuadrícula de fotos o lista/privacidad de mascotas. */}
          {activeTab === 'posts' ? (
            photoPosts.length === 0 ? (
              <View style={styles.emptyBox}>
                <View style={styles.emptyCircle}>
                  <Ionicons name="camera-outline" size={28} color="#3D3425" />
                </View>
                <Text style={styles.emptyTitle}>Sin publicaciones todavía</Text>
                <Text style={styles.emptySub}>
                  Cuando @{user.username} comparta fotos aparecerán en esta cuadrícula.
                </Text>
              </View>
            ) : (
              <View style={styles.gridContainer}>
                {photoPosts.map((item) => (
                  <View key={item.id} style={styles.gridItem}>
                    <Image source={{ uri: item.imageUrl }} style={styles.gridImg} resizeMode="cover" />
                  </View>
                ))}
              </View>
            )
          ) : user.isPetsPrivate ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyCircle}>
                <Ionicons name="lock-closed-outline" size={26} color="#3D3425" />
              </View>
              <Text style={styles.emptyTitle}>Mascotas en privado</Text>
              <Text style={styles.emptySub}>
                Este usuario puso sus mascotas en privado.
              </Text>
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <View style={styles.emptyCircle}>
                <Ionicons name="paw-outline" size={26} color="#3D3425" />
              </View>
              <Text style={styles.emptyTitle}>
                {user.petsCount > 0 ? `${user.petsCount} mascotas registradas` : 'Sin mascotas visibles'}
              </Text>
              <Text style={styles.emptySub}>
                Aquí aparecerán los compañeros registrados en la cuenta de @{user.username}.
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Menú de "Siguiendo ⌄": únicamente Agregar a favoritos, Silenciar y Dejar de seguir. */}
        <BottomSheet
          visible={followingSheetOpen}
          onClose={() => setFollowingSheetOpen(false)}
          title={user.username}
        >
          <TouchableOpacity
            style={styles.sheetRow}
            onPress={() => {
              setIsFavorite((prev) => !prev);
              setFollowingSheetOpen(false);
            }}
            activeOpacity={0.75}
          >
            <Text style={styles.sheetRowText}>
              {isFavorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}
            </Text>
            <Ionicons
              name={isFavorite ? 'star' : 'star-outline'}
              size={22}
              color={isFavorite ? '#C2A649' : '#3D3425'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.sheetRow}
            onPress={() => {
              setIsMuted((prev) => !prev);
              setFollowingSheetOpen(false);
            }}
            activeOpacity={0.75}
          >
            <Text style={styles.sheetRowText}>
              {isMuted ? 'Activar sonido / avisos' : 'Silenciar'}
            </Text>
            <Ionicons
              name={isMuted ? 'volume-mute' : 'volume-mute-outline'}
              size={22}
              color="#3D3425"
            />
          </TouchableOpacity>

          <TouchableOpacity style={styles.sheetRow} onPress={handleUnfollow} activeOpacity={0.75}>
            <Text style={[styles.sheetRowText, { color: '#E53935' }]}>Dejar de seguir</Text>
            <Ionicons name="person-remove-outline" size={21} color="#E53935" />
          </TouchableOpacity>
        </BottomSheet>

        {/* Menú de la campanita: elige Todas, Más relevantes o No para Publicaciones e Historias. */}
        <BottomSheet
          visible={notifSheetOpen}
          onClose={() => setNotifSheetOpen(false)}
          title={
            notifSection === 'main'
              ? `Notificaciones de ${user.username}`
              : notifSection === 'posts'
                ? 'Publicaciones'
                : 'Historias'
          }
        >
          {notifSection === 'main' ? (
            <>
              <TouchableOpacity
                style={styles.notifMenuRow}
                onPress={() => setNotifSection('posts')}
                activeOpacity={0.75}
              >
                <View style={styles.notifIconBox}>
                  <Ionicons name="images-outline" size={20} color="#3D3425" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sheetRowText}>Publicaciones</Text>
                  <Text style={styles.notifSubText}>{postsNotif}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#8C8275" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.notifMenuRow}
                onPress={() => setNotifSection('stories')}
                activeOpacity={0.75}
              >
                <View style={styles.notifIconBox}>
                  <Ionicons name="aperture-outline" size={20} color="#3D3425" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sheetRowText}>Historias</Text>
                  <Text style={styles.notifSubText}>{storiesNotif}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#8C8275" />
              </TouchableOpacity>
            </>
          ) : (
            <>
              {(['Todas', 'Más relevantes', 'No'] as NotifyLevel[]).map((level) => {
                const current = notifSection === 'posts' ? postsNotif : storiesNotif;
                const selected = current === level;
                return (
                  <TouchableOpacity
                    key={level}
                    style={styles.sheetRow}
                    onPress={() => {
                      if (notifSection === 'posts') setPostsNotif(level);
                      else setStoriesNotif(level);
                      setNotifSection('main');
                    }}
                    activeOpacity={0.75}
                  >
                    <View style={styles.levelLeft}>
                      <Ionicons
                        name={level === 'No' ? 'notifications-off-outline' : 'notifications-outline'}
                        size={20}
                        color="#3D3425"
                      />
                      <Text style={styles.sheetRowText}>{level}</Text>
                    </View>
                    {selected && <Ionicons name="checkmark" size={22} color="#3D3425" />}
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                style={styles.backNotifBtn}
                onPress={() => setNotifSection('main')}
                activeOpacity={0.75}
              >
                <Text style={styles.backNotifText}>Volver</Text>
              </TouchableOpacity>
            </>
          )}
        </BottomSheet>

        {/* Menú de los 3 puntos (...): únicamente Restringir y Bloquear. */}
        <BottomSheet
          visible={optionsSheetOpen}
          onClose={() => setOptionsSheetOpen(false)}
          title="Opciones"
        >
          <TouchableOpacity
            style={styles.sheetRow}
            onPress={() => {
              setIsRestricted((prev) => !prev);
              setOptionsSheetOpen(false);
            }}
            activeOpacity={0.75}
          >
            <Text style={styles.sheetRowText}>
              {isRestricted ? 'Quitar restricción' : 'Restringir'}
            </Text>
            <Ionicons name="shield-outline" size={21} color="#3D3425" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.sheetRow} onPress={handleBlockUser} activeOpacity={0.75}>
            <Text style={[styles.sheetRowText, { color: '#E53935' }]}>Bloquear</Text>
            <Ionicons name="ban-outline" size={21} color="#E53935" />
          </TouchableOpacity>
        </BottomSheet>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  // Contenedor de pantalla completa con el fondo crema oficial de PetFind.
  screen: {
    flex: 1,
    backgroundColor: '#FFF8DF',
  },
  // Barra superior blanca con la flecha de regreso, @usuario, campanita y 3 puntos.
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EFECE6',
  },
  iconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topUsername: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: '#3D3425',
    marginLeft: 4,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scrollBody: {
    flex: 1,
  },
  // Bloque blanco superior del perfil con foto, contadores y botón Seguir.
  headerCard: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 16,
  },
  avatarStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatarRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    padding: 3,
    borderWidth: 2,
    borderColor: '#E8DFCE',
    marginRight: 16,
  },
  avatarRingActive: {
    borderColor: '#D97736',
  },
  avatarCircle: {
    width: '100%',
    height: '100%',
    borderRadius: 39,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  statsColumn: {
    flex: 1,
  },
  fullName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#3D3425',
    marginBottom: 8,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statItem: {
    alignItems: 'flex-start',
  },
  statNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: '#3D3425',
  },
  statLabel: {
    fontSize: 11.5,
    color: '#6E6252',
    marginTop: 1,
  },
  bioText: {
    fontSize: 13.5,
    color: '#3D3425',
    lineHeight: 19,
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
  // Botón ancho de Seguir (café oscuro) que cambia a Siguiendo (crema con flechita) al activarlo.
  followBtn: {
    marginTop: 14,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#3D3425',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  followingBtn: {
    backgroundColor: '#F5EFE0',
    borderWidth: 1,
    borderColor: '#E8DFCE',
  },
  followBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFF8DF',
  },
  followingBtnText: {
    color: '#3D3425',
  },
  // Pestañas de Publicaciones y Mascotas + cuadrícula de 3 columnas.
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#EFECE6',
  },
  tabBtn: {
    flex: 1,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: '#3D3425',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 46,
    paddingHorizontal: 32,
  },
  emptyCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#3D3425',
    marginBottom: 6,
  },
  emptySub: {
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
  gridImg: {
    width: '100%',
    height: '100%',
  },
  // Filas de los menús deslizables (Siguiendo, Campanita y 3 puntos).
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F5EFE0',
  },
  sheetRowText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#3D3425',
  },
  notifMenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  notifIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifSubText: {
    fontSize: 12,
    color: '#8C8275',
    marginTop: 2,
  },
  levelLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backNotifBtn: {
    marginTop: 10,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backNotifText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3D3425',
  },
});