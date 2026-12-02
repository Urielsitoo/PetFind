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
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  collection,
  doc,
  onSnapshot,
  addDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { COLORS, SPACING, TYPOGRAPHY, SHADOWS } from '../config/theme';
import { BottomSheet } from '../components/shared/BottomSheet';
import { PostCard, PostItem } from '../components/home/PostCard';
import { CreatePostSheet } from '../components/home/CreatePostSheet';
import { UserProfileModal, VisitedUserProfile } from '../components/home/UserProfileModal';
import { PostLocationMapModal } from '../components/home/PostLocationMapModal';
import {
  NotificationsModal,
  NotificationItem,
  NotificationSettings,
  DEFAULT_NOTIFICATION_SETTINGS,
} from '../components/home/NotificationsModal';
import {
  StoryGalleryModal,
  StoryEditorModal,
  StoryViewerModal,
  StoryItem,
  OverlayTransform,
  STORY_TTL_MS,
} from '../components/home/StoryModals';

type FeedPost = PostItem & { uid?: string };

export const HomeScreen = ({ navigation }: any) => {
  const currentUid = auth.currentUser?.uid || '';
  const [currentUser, setCurrentUser] = useState({
    fullName: auth.currentUser?.displayName || 'Usuario PetFind',
    username: 'usuario_petfind',
    avatarUri: undefined as string | undefined,
  });

  // Estados de modales y hojas inferiores
  const [createMenuVisible, setCreateMenuVisible] = useState(false);
  const [postComposerVisible, setPostComposerVisible] = useState(false);
  const [storyGalleryVisible, setStoryGalleryVisible] = useState(false);
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [visitedUser, setVisitedUser] = useState<VisitedUserProfile | null>(null);
  const [locationMapPost, setLocationMapPost] = useState<PostItem | null>(null);

  // Estados de historias (propia y comunidad)
  const [myStory, setMyStory] = useState<StoryItem | null>(null);
  const [communityStories, setCommunityStories] = useState<StoryItem[]>([]);
  const [draftStoryUri, setDraftStoryUri] = useState<string | null>(null);
  const [editorVisible, setEditorVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  // Estados del feed de publicaciones y notificaciones
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(
    DEFAULT_NOTIFICATION_SETTINGS
  );
  const activeAlertsCount = 0;

  // 1. Carga datos reales del usuario logueado desde Firestore
  useEffect(() => {
    if (!currentUid) return;
    const unsub = onSnapshot(doc(db, 'users', currentUid), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setCurrentUser({
          fullName: d.fullName || auth.currentUser?.displayName || 'Usuario PetFind',
          username: d.username || 'usuario_petfind',
          avatarUri: d.avatarUri || undefined,
        });
      }
    });
    return () => unsub();
  }, [currentUid]);

  // 2. Carga publicaciones en tiempo real desde Firestore
  useEffect(() => {
    const q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const loaded: FeedPost[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            uid: d.uid || '',
            userName: d.userName || 'Usuario PetFind',
            username: d.username || 'usuario_petfind',
            avatarUri: d.avatarUri || undefined,
            location: d.location || undefined,
            latitude: d.latitude,
            longitude: d.longitude,
            hasActiveStory: false,
            timeAgo: 'Reciente',
            content: d.content || '',
            imageUrl: d.imageUrl || undefined,
            likes: d.likes || 0,
            liked: false,
            commentsCount: d.commentsCount || 0,
            sharesCount: d.sharesCount || 0,
            sharedByMe: false,
          };
        });
        setPosts(loaded);
      },
      (err) => console.warn('Error cargando posts:', err)
    );
    return () => unsub();
  }, []);

  // Limpia historias expiradas después de 24 horas
  useEffect(() => {
    const cleanExpired = () => {
      const now = Date.now();
      setMyStory((prev) => (prev && now - prev.createdAt < STORY_TTL_MS ? prev : null));
      setCommunityStories((prev) => prev.filter((s) => now - s.createdAt < STORY_TTL_MS));
    };

    const interval = setInterval(cleanExpired, 60000);
    return () => clearInterval(interval);
  }, []);

  const now = Date.now();
  const activeMyStory = myStory && now - myStory.createdAt < STORY_TTL_MS ? myStory : null;
  const orderedCommunity = communityStories
    .filter((s) => now - s.createdAt < STORY_TTL_MS)
    .sort((a, b) => Number(a.viewed) - Number(b.viewed));

  const viewerQueue: StoryItem[] = activeMyStory ? [activeMyStory, ...orderedCommunity] : orderedCommunity;
  const unreadCount = notifications.filter((n) => !n.read).length;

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
    if (notifSettings.pauseAll) return;

    setNotifications((prev) => {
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

  const removeNotificationByKey = (sourceKey: string) => {
    setNotifications((prev) => prev.filter((n) => n.sourceKey !== sourceKey));
  };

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

  // Publica la historia propia guardando el UID del usuario actual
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
      uid: currentUid,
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
          message: `A ${currentUser.fullName} le gustó el estado de ${story.userName}.`,
          thumbnailUri: story.imageUri,
        });
      }
    } else {
      removeNotificationByKey(key);
    }
  };

  const handleOpenPostComposer = () => {
    setCreateMenuVisible(false);
    setTimeout(() => setPostComposerVisible(true), 280);
  };

  // Publica el post en Firestore con tu uid, nombre y @usuario reales
  const handlePublishPost = async ({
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
    try {
      await addDoc(collection(db, 'posts'), {
        uid: currentUid,
        userName: currentUser.fullName,
        username: currentUser.username,
        avatarUri: currentUser.avatarUri || null,
        location: location || null,
        latitude: latitude ?? null,
        longitude: longitude ?? null,
        content: caption,
        imageUrl: imageUri || null,
        likes: 0,
        commentsCount: 0,
        sharesCount: 0,
        createdAt: serverTimestamp(),
      });
    } catch {
      Alert.alert('Error', 'No se pudo publicar en este momento.');
    }
  };

  // Solo el dueño de la publicación puede eliminarla
  const handleDeletePost = (post: FeedPost) => {
    if (post.uid !== currentUid) return;
    Alert.alert('Eliminar publicación', '¿Seguro que deseas borrar esta publicación?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDoc(doc(db, 'posts', post.id));
          } catch {
            Alert.alert('Error', 'No se pudo eliminar la publicación.');
          }
        },
      },
    ]);
  };

  // Otros usuarios solo pueden reportar la publicación
  const handleReportPost = (post: FeedPost) => {
    Alert.alert(
      'Reportar publicación',
      `¿Quieres reportar la publicación de @${post.username} por contenido inapropiado?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Reportar',
          style: 'destructive',
          onPress: async () => {
            try {
              await addDoc(collection(db, 'reports'), {
                postId: post.id,
                postAuthorUid: post.uid || '',
                reportedByUid: currentUid,
                reportedByUsername: currentUser.username,
                createdAt: serverTimestamp(),
              });
              Alert.alert('Reporte enviado', 'Gracias. Revisaremos esta publicación.');
            } catch {
              Alert.alert('Error', 'No se pudo enviar el reporte.');
            }
          },
        },
      ]
    );
  };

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
          message: `A ${currentUser.fullName} le gustó tu publicación.`,
          thumbnailUri: target.imageUrl,
        });
      }
    } else {
      removeNotificationByKey(key);
    }
  };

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

  const handlePressPostAuthor = (post: FeedPost) => {
    if (post.uid === currentUid || post.username === currentUser.username) {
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

  const handlePressPostLocation = (post: PostItem) => {
    setLocationMapPost(post);
  };

  const handleOpenNotifications = () => {
    setNotificationsVisible(true);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle="dark-content" />

      {/* Encabezado principal */}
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
        {/* Barra horizontal de historias */}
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

        {/* Tarjeta de acceso rápido a alertas cercanas */}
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

        {/* Feed de publicaciones */}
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
          posts.map((post) => {
            const isOwn = post.uid === currentUid;
            return (
              <View key={post.id}>
                <PostCard
                  post={{
                    ...post,
                    hasActiveStory: isOwn ? Boolean(activeMyStory) : post.hasActiveStory,
                  }}
                  onPressAuthor={() => handlePressPostAuthor(post)}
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
                {/* Solo el dueño ve Eliminar; los demás ven Reportar */}
                <View style={styles.postOwnerBar}>
                  {isOwn ? (
                    <TouchableOpacity
                      style={styles.postActionPill}
                      onPress={() => handleDeletePost(post)}
                    >
                      <Ionicons name="trash-outline" size={15} color="#E53935" />
                      <Text style={styles.deleteText}>Eliminar publicación</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={styles.postActionPill}
                      onPress={() => handleReportPost(post)}
                    >
                      <Ionicons name="flag-outline" size={15} color="#8C8275" />
                      <Text style={styles.reportText}>Reportar publicación</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Menú para crear publicación o historia */}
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

      <NotificationsModal
        visible={notificationsVisible}
        username={currentUser.username}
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

      {/* Visor manual de historias con validación individual de dueño */}
      <StoryViewerModal
        stories={viewerQueue}
        currentIndex={viewerIndex}
        currentUid={currentUid}
        onChangeIndex={setViewerIndex}
        onMarkViewed={handleMarkStoryViewed}
        onToggleLike={handleToggleStoryLike}
        onDeleteOwn={(storyId) => {
          if (myStory?.id === storyId && (!myStory.uid || myStory.uid === currentUid)) {
            setMyStory(null);
          }
        }}
      />

      <UserProfileModal
        visible={visitedUser !== null}
        user={visitedUser}
        onClose={() => setVisitedUser(null)}
      />

      <PostLocationMapModal
        visible={locationMapPost !== null}
        post={locationMapPost}
        onClose={() => setLocationMapPost(null)}
        onPressAuthor={(p) => handlePressPostAuthor(p as FeedPost)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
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
    backgroundColor: '#E53935',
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
    paddingBottom: 110,
  },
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
  postOwnerBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: SPACING.lg,
    marginTop: -6,
    marginBottom: 10,
  },
  postActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.neutralLight,
  },
  deleteText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#E53935',
  },
  reportText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8C8275',
  },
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