// src/screens/HomeScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  StatusBar,
  Alert,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context'; // protege márgenes del notch superior
import { Ionicons } from '@expo/vector-icons'; // iconos vectoriales
import { COLORS, SPACING, TYPOGRAPHY, SHADOWS } from '../config/theme'; // paleta oficial de PetFind
import { BottomSheet } from '../components/shared/BottomSheet'; // menú deslizable del botón +
import { PostCard, PostItem } from '../components/home/PostCard'; // tarjeta de publicación sin guardado
import { CreatePostSheet } from '../components/home/CreatePostSheet'; // editor completo con mapa
import { UserProfileModal, VisitedUserProfile } from '../components/home/UserProfileModal'; // perfil de otros usuarios
import { PostLocationMapModal } from '../components/home/PostLocationMapModal'; // mapa propio por publicación
import {
  NotificationsModal,
  NotificationItem,
  NotificationSettings,
  DEFAULT_NOTIFICATION_SETTINGS,
} from '../components/home/NotificationsModal'; // pantalla completa de notificaciones y ajustes
import {
  StoryGalleryModal,
  StoryEditorModal,
  StoryViewerModal,
  StoryItem,
  OverlayTransform,
  STORY_TTL_MS,
} from '../components/home/StoryModals'; // flujo completo de historias de 24h

export const HomeScreen = ({ navigation }: any) => {
  // Controladores de ventanas emergentes: menú Crear, editor, galería de historia, notificaciones y perfiles.
  const [createMenuVisible, setCreateMenuVisible] = useState(false);
  const [postComposerVisible, setPostComposerVisible] = useState(false);
  const [storyGalleryVisible, setStoryGalleryVisible] = useState(false);
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [visitedUser, setVisitedUser] = useState<VisitedUserProfile | null>(null);
  const [locationMapPost, setLocationMapPost] = useState<PostItem | null>(null);

  // Estados de historias propias y comunitarias, borrador del editor y visor activo.
  const [myStory, setMyStory] = useState<StoryItem | null>(null);
  const [communityStories, setCommunityStories] = useState<StoryItem[]>([]);
  const [draftStoryUri, setDraftStoryUri] = useState<string | null>(null);
  const [editorVisible, setEditorVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  // Muro de publicaciones, lista de notificaciones y configuración de notificaciones (Modo descanso, pausas, etc.).
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(
    DEFAULT_NOTIFICATION_SETTINGS
  );
  const activeAlertsCount = 0;

  // Revisa cada minuto y borra automáticamente cualquier historia que ya cumplió 24 horas.
  useEffect(() => {
    const cleanExpired = () => {
      const now = Date.now();
      setMyStory((prev) => (prev && now - prev.createdAt < STORY_TTL_MS ? prev : null));
      setCommunityStories((prev) => prev.filter((s) => now - s.createdAt < STORY_TTL_MS));
    };

    const interval = setInterval(cleanExpired, 60000);
    return () => clearInterval(interval);
  }, []);

  // Filtra historias vigentes y manda al final del carrusel las que ya viste (aro gris).
  const now = Date.now();
  const activeMyStory = myStory && now - myStory.createdAt < STORY_TTL_MS ? myStory : null;
  const orderedCommunity = communityStories
    .filter((s) => now - s.createdAt < STORY_TTL_MS)
    .sort((a, b) => Number(a.viewed) - Number(b.viewed));

  const viewerQueue: StoryItem[] = activeMyStory ? [activeMyStory, ...orderedCommunity] : orderedCommunity;
  const unreadCount = notifications.filter((n) => !n.read).length; // prende el punto rojo del corazón

  // Agrega una notificación respetando las pausas y eliminando cualquier duplicado con la misma sourceKey.
  const pushNotification = ({
    sourceKey,
    icon,
    message,
    thumbnailUri,
  }: {
    sourceKey?: string;
    icon: React.ComponentProps<typeof Ionicons>['name'];
    message: string;
    thumbnailUri?: string;
  }) => {
    if (notifSettings.pauseAll) return; // si el usuario pausó las notificaciones push, no agrega nada

    setNotifications((prev) => {
      // Si ya existía una notificación de ese mismo like/acción, la reemplaza en vez de apilar duplicados.
      const withoutDuplicate = sourceKey ? prev.filter((n) => n.sourceKey !== sourceKey) : prev;
      return [
        {
          id: Date.now().toString(),
          sourceKey,
          icon,
          message,
          timeAgo: 'Ahora',
          read: false,
          thumbnailUri,
        },
        ...withoutDuplicate,
      ];
    });
  };

  // Elimina una notificación por su clave única (se usa al quitar un Me gusta en publicación o historia).
  const removeNotificationByKey = (sourceKey: string) => {
    setNotifications((prev) => prev.filter((n) => n.sourceKey !== sourceKey));
  };

  // Abre la galería de historia (espera 280ms si viene del BottomSheet para no bloquear iOS).
  const handleOpenStoryGallery = (fromMenu = false) => {
    if (fromMenu) {
      setCreateMenuVisible(false);
      setTimeout(() => setStoryGalleryVisible(true), 280);
    } else {
      setStoryGalleryVisible(true);
    }
  };

  const handleStoryPhotoSelected = (uri: string) => {
    setStoryGalleryVisible(false);
    setDraftStoryUri(uri);
    setTimeout(() => setEditorVisible(true), 280);
  };

  // Publica la historia en el carrusel con marca de tiempo para caducar a las 24h.
  const handleShareStory = (data: {
    overlayText?: string;
    textTransform?: OverlayTransform;
    overlayEmoji?: string;
    overlayFeeling?: string;
    emojiTransform?: OverlayTransform;
  }) => {
    if (!draftStoryUri) return;
    const created: StoryItem = {
      id: `my-${Date.now()}`,
      userName: 'Tu historia',
      imageUri: draftStoryUri,
      createdAt: Date.now(),
      overlayText: data.overlayText,
      textTransform: data.textTransform,
      overlayEmoji: data.overlayEmoji,
      overlayFeeling: data.overlayFeeling,
      emojiTransform: data.emojiTransform,
      viewed: false,
      liked: false,
      isOwn: true,
    };
    setMyStory(created);
    setEditorVisible(false);
    setDraftStoryUri(null);
  };

  const handleMarkStoryViewed = (storyId: string) => {
    if (myStory && myStory.id === storyId) {
      setMyStory((prev) => (prev ? { ...prev, viewed: true } : null));
    } else {
      setCommunityStories((prev) =>
        prev.map((s) => (s.id === storyId ? { ...s, viewed: true } : s))
      );
    }
  };

  // Da o quita like en una historia; si quita el like también borra la notificación correspondiente.
  const handleToggleStoryLike = (story: StoryItem) => {
    const nextLiked = !story.liked;
    const key = `like-story-${story.id}`;

    if (myStory && myStory.id === story.id) {
      setMyStory((prev) => (prev ? { ...prev, liked: nextLiked } : null));
    } else {
      setCommunityStories((prev) =>
        prev.map((s) => (s.id === story.id ? { ...s, liked: nextLiked } : s))
      );
    }

    if (nextLiked) {
      if (notifSettings.likesAndReactions) {
        pushNotification({
          sourceKey: key,
          icon: 'heart',
          message: `A Usuario PetFind le gustó el estado de ${story.userName}.`,
          thumbnailUri: story.imageUri,
        });
      }
    } else {
      removeNotificationByKey(key); // quita el aviso al desmarcar el corazón
    }
  };

  const handleOpenPostComposer = () => {
    setCreateMenuVisible(false);
    setTimeout(() => setPostComposerVisible(true), 280);
  };

  // Publica un post nuevo arriba del muro guardando también sus coordenadas exactas.
  const handlePublishPost = ({
    caption,
    imageUri,
    location,
    latitude,
    longitude,
  }: {
    caption: string;
    imageUri: string | null;
    location: string;
    latitude?: number;
    longitude?: number;
  }) => {
    const newPost: PostItem = {
      id: Date.now().toString(),
      userName: 'Usuario PetFind',
      username: 'usuario_petfind',
      location: location || undefined,
      latitude,
      longitude,
      hasActiveStory: Boolean(activeMyStory),
      timeAgo: 'Hace un momento',
      content: caption,
      imageUrl: imageUri || undefined,
      likes: 0,
      liked: false,
      commentsCount: 0,
      sharesCount: 0,
      sharedByMe: false,
    };
    setPosts((prev) => [newPost, ...prev]);
  };

  // Da o quita like sin duplicar avisos: si se quita el like, se elimina la notificación de la lista.
  const handleTogglePostLike = (postId: string) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;

    const nextLiked = !target.liked;
    const key = `like-post-${postId}`;

    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? { ...post, liked: nextLiked, likes: nextLiked ? post.likes + 1 : post.likes - 1 }
          : post
      )
    );

    if (nextLiked) {
      if (notifSettings.likesAndReactions) {
        pushNotification({
          sourceKey: key,
          icon: 'heart',
          message: 'A Usuario PetFind le gustó tu publicación.',
          thumbnailUri: target.imageUrl,
        });
      }
    } else {
      removeNotificationByKey(key); // evita acumular 4 notificaciones al dar/quitar like varias veces
    }
  };

  // Solo suma +1 al contador si realmente compartió y respeta el interruptor de "Compartidos".
  const handleSharePost = async (post: PostItem) => {
    try {
      const result = await Share.share({
        message: `${post.username} compartió en PetFind: "${post.content || 'Mira esta foto de mi mascota'}"`,
      });

      if (result.action === Share.sharedAction && !post.sharedByMe) {
        setPosts((prev) =>
          prev.map((item) =>
            item.id === post.id
              ? { ...item, sharesCount: item.sharesCount + 1, sharedByMe: true }
              : item
          )
        );
        if (notifSettings.shares) {
          pushNotification({
            sourceKey: `share-post-${post.id}`,
            icon: 'paper-plane-outline',
            message: 'Compartiste una publicación en PetFind.',
            thumbnailUri: post.imageUrl,
          });
        }
      }
    } catch {
      Alert.alert('Error', 'No se pudo compartir la publicación.');
    }
  };

  // Abre tu pestaña Perfil o el modal de perfil completo si se toca otro usuario.
  const handlePressPostAuthor = (post: PostItem) => {
    if (post.username === 'usuario_petfind') {
      navigation?.navigate('Perfil');
      return;
    }

    const authorPosts = posts
      .filter((p) => p.username === post.username)
      .map((p) => ({ id: p.id, imageUrl: p.imageUrl }));

    setVisitedUser({
      username: post.username,
      fullName: post.userName,
      bio: 'Parte de la comunidad PetFind.',
      location: post.location,
      avatarUri: post.avatarUri,
      hasActiveStory: post.hasActiveStory,
      followersCount: 0,
      petsCount: 0,
      isPetsPrivate: false,
      posts: authorPosts,
    });
  };

  // Abre el mapa individual de la publicación al tocar su ubicación.
  const handlePressPostLocation = (post: PostItem) => {
    setLocationMapPost(post);
  };

  // Abre la pantalla completa de notificaciones y apaga el puntito rojo marcando todas como leídas.
  const handleOpenNotifications = () => {
    setNotificationsVisible(true);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      {/* Encabezado superior: botón +, título PetFind y corazón de notificaciones. */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerIconBtn}
          onPress={() => setCreateMenuVisible(true)}
          activeOpacity={0.7}
        >
          <Ionicons name="add" size={30} color={COLORS.neutralDark} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>PetFind</Text>

        <TouchableOpacity
          style={styles.headerIconBtn}
          onPress={handleOpenNotifications}
          activeOpacity={0.7}
        >
          <Ionicons name="heart-outline" size={26} color={COLORS.neutralDark} />
          {unreadCount > 0 && <View style={styles.notifDot} />}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Carrusel horizontal de historias vigentes (< 24h). */}
        <View style={styles.storiesContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.storiesList}
          >
            <TouchableOpacity
              style={styles.storyCardItem}
              onPress={() => (activeMyStory ? setViewerIndex(0) : handleOpenStoryGallery(false))}
              activeOpacity={0.85}
            >
              <View
                style={[
                  styles.storyRingBase,
                  activeMyStory
                    ? activeMyStory.viewed
                      ? styles.storyRingViewed
                      : styles.storyRingActive
                    : styles.storyRingEmpty,
                ]}
              >
                <View style={styles.storyInnerGap}>
                  {activeMyStory ? (
                    <Image source={{ uri: activeMyStory.imageUri }} style={styles.storyAvatarImage} />
                  ) : (
                    <View style={styles.storyPlaceholder}>
                      <Ionicons name="person" size={32} color={COLORS.neutralMedium} />
                    </View>
                  )}
                </View>

                <TouchableOpacity
                  style={styles.myStoryPlusBadge}
                  onPress={() => handleOpenStoryGallery(false)}
                  activeOpacity={0.85}
                >
                  <Ionicons name="add" size={16} color={COLORS.white} />
                </TouchableOpacity>
              </View>

              <Text style={styles.storyName} numberOfLines={1}>
                Tu historia
              </Text>
            </TouchableOpacity>

            {orderedCommunity.map((story, idx) => (
              <TouchableOpacity
                key={story.id}
                style={styles.storyCardItem}
                onPress={() => setViewerIndex(activeMyStory ? idx + 1 : idx)}
                activeOpacity={0.85}
              >
                <View
                  style={[
                    styles.storyRingBase,
                    story.viewed ? styles.storyRingViewed : styles.storyRingActive,
                  ]}
                >
                  <View style={styles.storyInnerGap}>
                    <Image source={{ uri: story.imageUri }} style={styles.storyAvatarImage} />
                  </View>
                </View>
                <Text style={styles.storyName} numberOfLines={1}>
                  {story.userName}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Tarjeta de acceso rápido hacia la pantalla de Mascotas Perdidas. */}
        <View style={styles.mapCard}>
          <View style={styles.mapHeader}>
            <View style={styles.mapTitleRow}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: activeAlertsCount > 0 ? COLORS.danger : COLORS.neutralMedium },
                ]}
              />
              <Text style={styles.mapTitle}>Alertas cercanas</Text>
            </View>
            <View
              style={[
                styles.mapBadgeContainer,
                { backgroundColor: activeAlertsCount > 0 ? COLORS.danger : COLORS.neutralLight },
              ]}
            >
              <Text
                style={[
                  styles.mapBadgeText,
                  { color: activeAlertsCount > 0 ? COLORS.white : COLORS.neutralMedium },
                ]}
              >
                {activeAlertsCount > 0 ? `${activeAlertsCount} reportes` : 'Sin reportes'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.mapPreview}
            onPress={() => navigation?.navigate('Mapa')}
            activeOpacity={0.8}
          >
            <View style={styles.mapIconCircle}>
              <Ionicons name="location-outline" size={22} color={COLORS.primary} />
            </View>
            <View style={styles.mapInfo}>
              <Text style={styles.mapZoneTitle}>Camargo, Tamps.</Text>
              <Text style={styles.mapSubtext}>
                {activeAlertsCount > 0
                  ? 'Hay mascotas reportadas cerca de tu ubicación'
                  : 'Todo tranquilo en tu zona por el momento'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.neutralMedium} />
          </TouchableOpacity>
        </View>

        {/* Estado vacío o muro de publicaciones de la comunidad. */}
        {posts.length === 0 ? (
          <View style={styles.emptyFeedCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="images-outline" size={28} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>Aún no hay publicaciones</Text>
            <Text style={styles.emptySubtitle}>
              Toca el botón + arriba a la izquierda para compartir una foto o historia con la comunidad.
            </Text>
          </View>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={{
                ...post,
                hasActiveStory: post.username === 'usuario_petfind' ? Boolean(activeMyStory) : post.hasActiveStory,
              }}
              onPressAuthor={handlePressPostAuthor}
              onPressLocation={handlePressPostLocation}
              onToggleLike={handleTogglePostLike}
              onComment={(targetPost) => {
                if (notifSettings.commentsAndReplies) {
                  pushNotification({
                    sourceKey: `comment-post-${targetPost.id}`,
                    icon: 'chatbubble-outline',
                    message: 'Abriste comentarios en una publicación.',
                    thumbnailUri: targetPost.imageUrl,
                  });
                }
                Alert.alert('Comentarios', 'Se conectará con Firestore en la siguiente fase.');
              }}
              onShare={handleSharePost}
            />
          ))
        )}
      </ScrollView>

      {/* Menú Crear (+) para elegir entre Publicación o Historia. */}
      <BottomSheet visible={createMenuVisible} onClose={() => setCreateMenuVisible(false)} title="Crear">
        <TouchableOpacity style={styles.modalOption} onPress={handleOpenPostComposer} activeOpacity={0.75}>
          <View style={styles.modalOptionIcon}>
            <Ionicons name="image-outline" size={22} color={COLORS.primary} />
          </View>
          <Text style={styles.modalOptionTitle}>Publicación</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.modalOption} onPress={() => handleOpenStoryGallery(true)} activeOpacity={0.75}>
          <View style={styles.modalOptionIcon}>
            <Ionicons name="add-circle-outline" size={22} color={COLORS.primary} />
          </View>
          <Text style={styles.modalOptionTitle}>Historia</Text>
        </TouchableOpacity>
      </BottomSheet>

      {/* Pantalla completa de Notificaciones y Ajustes (Modo descanso, Pausar, Tu contenido). */}
      <NotificationsModal
        visible={notificationsVisible}
        username="usuario_petfind"
        notifications={notifications}
        settings={notifSettings}
        onChangeSettings={setNotifSettings}
        onClose={() => setNotificationsVisible(false)}
      />

      <CreatePostSheet
        visible={postComposerVisible}
        onClose={() => setPostComposerVisible(false)}
        onPublish={handlePublishPost}
      />

      <StoryGalleryModal
        visible={storyGalleryVisible}
        onClose={() => setStoryGalleryVisible(false)}
        onPhotoSelected={handleStoryPhotoSelected}
      />

      <StoryEditorModal
        visible={editorVisible}
        imageUri={draftStoryUri}
        onClose={() => setEditorVisible(false)}
        onShare={handleShareStory}
      />

      <StoryViewerModal
        stories={viewerQueue}
        currentIndex={viewerIndex}
        onChangeIndex={setViewerIndex}
        onMarkViewed={handleMarkStoryViewed}
        onToggleLike={handleToggleStoryLike}
        onDeleteOwn={() => setMyStory(null)}
      />

      {/* Perfil completo de otros usuarios al tocar su @usuario en el feed. */}
      <UserProfileModal
        visible={visitedUser !== null}
        user={visitedUser}
        onClose={() => setVisitedUser(null)}
      />

      {/* Mapa propio de cada publicación al tocar la ubicación debajo del @usuario. */}
      <PostLocationMapModal
        visible={locationMapPost !== null}
        post={locationMapPost}
        onClose={() => setLocationMapPost(null)}
        onPressAuthor={handlePressPostAuthor}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  // Encabezado blanco superior y contenedor principal del feed.
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    height: 52,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.neutralLight,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  notifDot: {
    position: 'absolute',
    top: 8,
    right: 7,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#E53935', // punto rojo de notificaciones sin leer
    borderWidth: 1.5,
    borderColor: COLORS.white,
  },
  headerTitle: {
    fontSize: 23,
    fontWeight: '700',
    color: COLORS.neutralDark,
    letterSpacing: 0.3,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingBottom: 110, // deja espacio para la barra flotante de abajo
  },
  // Carrusel de historias con los 3 estados del aro (vacío, activo en terracota y visto en gris).
  storiesContainer: {
    backgroundColor: COLORS.white,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.neutralLight,
  },
  storiesList: {
    paddingHorizontal: 14,
    gap: 14,
  },
  storyCardItem: {
    alignItems: 'center',
    width: 84,
  },
  storyRingBase: {
    width: 80,
    height: 80,
    borderRadius: 40,
    padding: 3,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
    position: 'relative',
  },
  storyRingEmpty: {
    borderWidth: 1.5,
    borderColor: COLORS.neutralLight,
  },
  storyRingActive: {
    borderWidth: 3,
    borderColor: '#D97736',
  },
  storyRingViewed: {
    borderWidth: 2.5,
    borderColor: '#CFC8BC',
  },
  storyInnerGap: {
    width: '100%',
    height: '100%',
    borderRadius: 37,
    backgroundColor: COLORS.white,
    padding: 2.5,
    overflow: 'hidden',
  },
  storyAvatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 34,
  },
  storyPlaceholder: {
    flex: 1,
    borderRadius: 34,
    backgroundColor: COLORS.neutralLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  myStoryPlusBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.primary,
    borderWidth: 2.5,
    borderColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  storyName: {
    fontSize: 12,
    color: COLORS.neutralDark,
    fontWeight: '500',
  },
  // Tarjeta de acceso rápido a las alertas cercanas del mapa y tarjeta vacía del muro.
  mapCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
    borderRadius: 16,
    padding: SPACING.md,
    ...SHADOWS.card,
  },
  mapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  mapTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  mapTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.neutralDark,
  },
  mapBadgeContainer: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  mapBadgeText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
  },
  mapPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.secondaryLight,
    borderRadius: 12,
    padding: SPACING.md,
  },
  mapIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
  },
  mapInfo: {
    flex: 1,
  },
  mapZoneTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.neutralDark,
  },
  mapSubtext: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neutralMedium,
    marginTop: 2,
  },
  emptyFeedCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.sm,
    borderRadius: 16,
    paddingVertical: 32,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    ...SHADOWS.card,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.secondaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.neutralDark,
    marginBottom: 6,
  },
  emptySubtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neutralMedium,
    textAlign: 'center',
    lineHeight: 18,
  },
  // Opciones del menú deslizable Crear (+).
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  modalOptionIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.secondaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  modalOptionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.neutralDark,
  },
});