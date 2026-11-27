// src/components/home/NotificationsModal.tsx
import React, { useState, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  Image,
  StyleSheet,
  Modal,
  Platform,
  Animated,
  Dimensions,
  Easing,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // protege márgenes del notch y barra superior
import { Ionicons } from '@expo/vector-icons'; // iconos vectoriales

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window'); // medidas exactas para las capas deslizables

// Estructura de cada notificación; sourceKey evita que los Me gusta se dupliquen.
export interface NotificationItem {
  id: string;
  sourceKey?: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  message: string;
  timeAgo: string;
  read: boolean;
  thumbnailUri?: string;
}

// Preferencias de notificaciones configurables por el usuario (listo para Firestore).
export interface NotificationSettings {
  bannerDismissed: boolean;
  quietModeEnabled: boolean;
  quietStartHour: number;
  quietEndHour: number;
  pauseAll: boolean;
  followingOnly: boolean;
  likesAndReactions: boolean;
  commentsAndReplies: boolean;
  shares: boolean;
  lostPetsAlerts: boolean;
  adoptionUpdates: boolean;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  bannerDismissed: false,
  quietModeEnabled: false,
  quietStartHour: 22,
  quietEndHour: 7,
  pauseAll: false,
  followingOnly: false,
  likesAndReactions: true,
  commentsAndReplies: true,
  shares: true,
  lostPetsAlerts: true,
  adoptionUpdates: true,
};

interface NotificationsModalProps {
  visible: boolean;
  username: string;
  notifications: NotificationItem[];
  settings: NotificationSettings;
  onChangeSettings: (next: NotificationSettings) => void;
  onClose: () => void;
}

// Convierte una hora numérica (0-23) a formato reloj de 24 horas (ej. 7 -> "07:00").
const formatHour = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

interface SwipeableLayerHandle {
  close: () => void; // permite cerrar la subpantalla con animación desde la flecha <
}

interface SwipeableLayerProps {
  zIndex: number;
  topPadding: number;
  onCloseComplete: () => void;
  children: React.ReactNode;
}

// Capa deslizable solo para subpantallas (Ajustes y Modo descanso):
// permite regresar deslizando el dedo hacia la derecha mientras deja ver la vista anterior detrás.
const SwipeableLayer = forwardRef<SwipeableLayerHandle, SwipeableLayerProps>(
  ({ zIndex, topPadding, onCloseComplete, children }, ref) => {
    const scrollRef = useRef<any>(null);
    const entryX = useRef(new Animated.Value(SCREEN_WIDTH)).current; // anima la entrada y el cierre con botón <
    const scrollX = useRef(new Animated.Value(SCREEN_WIDTH)).current; // rastrea el arrastre horizontal del dedo
    const initializedAndroidRef = useRef(false); // coloca el scroll en la página 1 en Android
    const readyToSwipeCloseRef = useRef(false); // habilita el cierre por gesto al terminar la entrada
    const closedRef = useRef(false); // evita ejecutar onCloseComplete dos veces

    // Desmonta esta subpantalla una sola vez cuando ya salió por completo hacia la derecha.
    const finishClose = () => {
      if (closedRef.current) return;
      closedRef.current = true;
      onCloseComplete();
    };

    // Anima la entrada suave desde la derecha al abrir Ajustes o Modo descanso.
    useEffect(() => {
      const anim = Animated.timing(entryX, {
        toValue: 0,
        duration: 230,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });

      anim.start(() => {
        readyToSwipeCloseRef.current = true;
      });

      return () => anim.stop();
    }, [entryX]);

    // Expone close() para cerrar suavemente hacia la derecha al tocar la flecha <.
    useImperativeHandle(ref, () => ({
      close: () => {
        if (closedRef.current) return;
        Animated.timing(entryX, {
          toValue: SCREEN_WIDTH,
          duration: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start(finishClose);
      },
    }));

    // En Android, apenas mide el ancho doble, posiciona el scroll en la página de contenido.
    const handleContentSizeChange = (contentWidth: number) => {
      if (Platform.OS === 'android' && !initializedAndroidRef.current && contentWidth >= SCREEN_WIDTH * 2) {
        initializedAndroidRef.current = true;
        scrollRef.current?.scrollTo?.({ x: SCREEN_WIDTH, animated: false });
        scrollX.setValue(SCREEN_WIDTH);
      }
    };

    // Detecta cuando el usuario terminó de deslizar hacia la derecha hasta la página transparente.
    const handleScrollFinish = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const x = e.nativeEvent.contentOffset.x;
      if (readyToSwipeCloseRef.current && x <= 15) {
        finishClose();
      }
    };

    // Atenúa suavemente la pantalla anterior y se aclara conforme arrastras a la derecha.
    const swipeBackdrop = scrollX.interpolate({
      inputRange: [0, SCREEN_WIDTH],
      outputRange: [0, 0.2],
      extrapolate: 'clamp',
    });
    const entryBackdrop = entryX.interpolate({
      inputRange: [0, SCREEN_WIDTH],
      outputRange: [1, 0],
      extrapolate: 'clamp',
    });
    const backdropOpacity = Animated.multiply(swipeBackdrop, entryBackdrop);

    return (
      <View style={[styles.layerWrapper, { zIndex }]} pointerEvents="box-none">
        {/* Fondo tenue sobre la pantalla anterior que desaparece al regresar. */}
        <Animated.View
          pointerEvents="none"
          style={[styles.dimBackdrop, { opacity: backdropOpacity }]}
        />

        {/* Contenedor que anima la entrada/salida lateral sin afectar el scroll interno. */}
        <Animated.View
          style={[styles.animatedLayer, { transform: [{ translateX: entryX }] }]}
        >
          <Animated.ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled // encaja siempre en abierto o cerrado
            bounces={false} // sin rebote lateral en iOS
            overScrollMode="never" // sin brillo de borde en Android
            contentOffset={{ x: SCREEN_WIDTH, y: 0 }} // inicia directo en la página de contenido
            contentInsetAdjustmentBehavior="never" // evita desajustes arriba en iOS
            automaticallyAdjustContentInsets={false}
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            scrollEventThrottle={16}
            onContentSizeChange={handleContentSizeChange}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { x: scrollX } } }],
              { useNativeDriver: true }
            )}
            onMomentumScrollEnd={handleScrollFinish}
            onScrollEndDrag={handleScrollFinish}
          >
            {/* Página 0 transparente que deja ver la pantalla anterior al deslizar. */}
            <TouchableOpacity
              style={styles.transparentPage}
              activeOpacity={1}
              onPress={finishClose}
            />

            {/* Página 1 con el contenido real en fondo crema y sombra izquierda. */}
            <View style={[styles.contentPage, { paddingTop: topPadding }]}>
              {children}
            </View>
          </Animated.ScrollView>
        </Animated.View>
      </View>
    );
  }
);

export const NotificationsModal = ({
  visible,
  username,
  notifications,
  settings,
  onChangeSettings,
  onClose,
}: NotificationsModalProps) => {
  const insets = useSafeAreaInsets(); // protege márgenes en iOS y Android
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 24);
  const bottomPadding = Math.max(insets.bottom, 20);

  // Controla las dos subpantallas deslizables encima de la lista principal de notificaciones.
  const [showSettings, setShowSettings] = useState(false);
  const [showQuiet, setShowQuiet] = useState(false);

  const settingsLayerRef = useRef<SwipeableLayerHandle | null>(null);
  const quietLayerRef = useRef<SwipeableLayerHandle | null>(null);

  // Al abrir el corazón desde Inicio, siempre arranca limpio en la pantalla principal.
  useEffect(() => {
    if (visible) {
      setShowSettings(false);
      setShowQuiet(false);
    }
  }, [visible]);

  // Botón físico atrás de Android: cierra primero Modo descanso, luego Ajustes y al final el Modal.
  const handleHardwareBack = () => {
    if (showQuiet) quietLayerRef.current?.close();
    else if (showSettings) settingsLayerRef.current?.close();
    else onClose();
  };

  // Modifica una sola preferencia sin alterar las demás opciones guardadas.
  const updateSetting = <K extends keyof NotificationSettings>(
    key: K,
    value: NotificationSettings[K]
  ) => {
    onChangeSettings({ ...settings, [key]: value });
  };

  // Suma o resta 1 hora de forma circular (después de las 23:00 pasa a las 00:00).
  const adjustHour = (key: 'quietStartHour' | 'quietEndHour', delta: number) => {
    const nextHour = (settings[key] + delta + 24) % 24;
    updateSetting(key, nextHour);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide" // sube desde abajo al abrir y baja al cerrar, igual que Publicación
      statusBarTranslucent
      onRequestClose={handleHardwareBack}
    >
      {/* CAPA BASE: Lista principal de notificaciones (fija, sin swipe; se cierra con la flecha <). */}
      <View style={[styles.baseScreen, { paddingTop: topPadding }]}>
        {/* Barra superior con botón regresar, @usuario y botón de campana con engrane. */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.circleBtn}
            onPress={onClose} // baja el modal hacia abajo sin destellos
            activeOpacity={0.75}
          >
            <Ionicons name="chevron-back" size={24} color="#3D3425" />
          </TouchableOpacity>

          <Text style={styles.topUsername} numberOfLines={1}>
            @{username}
          </Text>

          {/* Abre la capa deslizable de configuración de notificaciones. */}
          <TouchableOpacity
            style={styles.circleBtn}
            onPress={() => setShowSettings(true)}
            activeOpacity={0.75}
          >
            <View style={styles.bellGearWrap}>
              <Ionicons name="notifications-outline" size={22} color="#3D3425" />
              <View style={styles.miniGearBadge}>
                <Ionicons name="settings" size={10} color="#FFF8DF" />
              </View>
            </View>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.bodyScroll}
          contentContainerStyle={{ paddingBottom: bottomPadding + 20 }}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
        >
          {/* Aviso superior si el usuario pausó notificaciones o activó el Modo descanso. */}
          {(settings.pauseAll || settings.quietModeEnabled) && (
            <TouchableOpacity
              style={styles.pausedBanner}
              onPress={() => setShowSettings(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="moon-outline" size={18} color="#8C7A5B" />
              <Text style={styles.pausedBannerText}>
                {settings.pauseAll
                  ? 'Notificaciones push pausadas temporalmente'
                  : `Modo descanso activo (${formatHour(settings.quietStartHour)} - ${formatHour(settings.quietEndHour)})`}
              </Text>
              <Ionicons name="chevron-forward" size={16} color="#8C7A5B" />
            </TouchableOpacity>
          )}

          {/* Estado vacío limpio o lista de interacciones recientes con miniatura de foto. */}
          {notifications.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="notifications-off-outline" size={30} color="#3D3425" />
              </View>
              <Text style={styles.emptyTitle}>Sin notificaciones por ahora</Text>
              <Text style={styles.emptySub}>
                Cuando alguien reaccione a tus publicaciones, historias o reportes de mascotas aparecerá aquí.
              </Text>
            </View>
          ) : (
            <View style={styles.listSection}>
              <Text style={styles.sectionHeading}>Recientes</Text>

              {notifications.map((item) => (
                <View key={item.id} style={styles.notifCardRow}>
                  <View
                    style={[
                      styles.notifAvatarCircle,
                      item.icon === 'heart' && styles.notifAvatarHeart,
                    ]}
                  >
                    <Ionicons
                      name={item.icon}
                      size={20}
                      color={item.icon === 'heart' ? '#E53935' : '#3D3425'}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.notifMessage}>{item.message}</Text>
                    <Text style={styles.notifTime}>{item.timeAgo}</Text>
                  </View>

                  {Boolean(item.thumbnailUri) && (
                    <Image
                      source={{ uri: item.thumbnailUri }}
                      style={styles.notifThumb}
                      resizeMode="cover"
                    />
                  )}
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        {/* SUBPANTALLA 1: Configuración de notificaciones (deslizable hacia la derecha para volver a la lista). */}
        {showSettings && (
          <SwipeableLayer
            ref={settingsLayerRef}
            zIndex={2}
            topPadding={topPadding}
            onCloseComplete={() => setShowSettings(false)}
          >
            <View style={styles.topBar}>
              <TouchableOpacity
                style={styles.circleBtn}
                onPress={() => settingsLayerRef.current?.close()}
                activeOpacity={0.75}
              >
                <Ionicons name="chevron-back" size={24} color="#3D3425" />
              </TouchableOpacity>
              <Text style={styles.topBarTitle}>Notificaciones</Text>
              <View style={{ width: 40 }} />
            </View>

            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={{ paddingBottom: bottomPadding + 24 }}
              showsVerticalScrollIndicator={false}
              alwaysBounceVertical={false}
              nestedScrollEnabled
              overScrollMode="never"
            >
              {/* Banner informativo que desaparece permanentemente al cerrarlo con la X. */}
              {!settings.bannerDismissed && (
                <View style={styles.infoBanner}>
                  <Text style={styles.infoBannerText}>
                    Reagrupamos y simplificamos la configuración de las notificaciones para que sean más fáciles de administrar.
                  </Text>
                  <TouchableOpacity
                    onPress={() => updateSetting('bannerDismissed', true)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="close" size={19} color="#6E6252" />
                  </TouchableOpacity>
                </View>
              )}

              {/* Tarjeta principal: Modo descanso, Pausar notificaciones push y Solo de perfiles que sigues. */}
              <View style={styles.settingsCard}>
                <TouchableOpacity
                  style={styles.settingRow}
                  onPress={() => setShowQuiet(true)}
                  activeOpacity={0.75}
                >
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.settingTitle}>Modo descanso</Text>
                    <Text style={styles.settingSub}>
                      {settings.quietModeEnabled
                        ? `Activado de ${formatHour(settings.quietStartHour)} a ${formatHour(settings.quietEndHour)}`
                        : 'Pausar notificaciones automáticamente por la noche'}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={19} color="#8C8275" />
                </TouchableOpacity>

                <View style={styles.rowDivider} />

                <View style={styles.settingRow}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.settingTitle}>Pausar notificaciones push</Text>
                    <Text style={styles.settingSub}>Pausar notificaciones temporalmente</Text>
                  </View>
                  <Switch
                    value={settings.pauseAll}
                    onValueChange={(v) => updateSetting('pauseAll', v)}
                    trackColor={{ false: '#E0D7C6', true: '#3D3425' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <View style={styles.rowDivider} />

                <View style={styles.settingRow}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.settingTitle}>Solo de perfiles que sigues</Text>
                    <Text style={styles.settingSub}>
                      Recibe notificaciones solo sobre interacciones de perfiles que sigues
                    </Text>
                  </View>
                  <Switch
                    value={settings.followingOnly}
                    onValueChange={(v) => updateSetting('followingOnly', v)}
                    trackColor={{ false: '#E0D7C6', true: '#3D3425' }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>

              {/* Controles de Tu contenido: Likes, Comentarios y Compartidos. */}
              <Text style={styles.groupTitle}>Tu contenido</Text>
              <View style={styles.settingsCard}>
                <View style={styles.settingRow}>
                  <Ionicons name="heart-outline" size={22} color="#3D3425" style={styles.rowIcon} />
                  <Text style={[styles.settingTitle, { flex: 1 }]}>Me gusta y reacciones</Text>
                  <Switch
                    value={settings.likesAndReactions && !settings.pauseAll}
                    disabled={settings.pauseAll}
                    onValueChange={(v) => updateSetting('likesAndReactions', v)}
                    trackColor={{ false: '#E0D7C6', true: '#3D3425' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <View style={styles.rowDivider} />

                <View style={styles.settingRow}>
                  <Ionicons name="chatbubble-outline" size={21} color="#3D3425" style={styles.rowIcon} />
                  <Text style={[styles.settingTitle, { flex: 1 }]}>Comentarios y respuestas</Text>
                  <Switch
                    value={settings.commentsAndReplies && !settings.pauseAll}
                    disabled={settings.pauseAll}
                    onValueChange={(v) => updateSetting('commentsAndReplies', v)}
                    trackColor={{ false: '#E0D7C6', true: '#3D3425' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <View style={styles.rowDivider} />

                <View style={styles.settingRow}>
                  <Ionicons name="paper-plane-outline" size={21} color="#3D3425" style={styles.rowIcon} />
                  <Text style={[styles.settingTitle, { flex: 1 }]}>Compartidos</Text>
                  <Switch
                    value={settings.shares && !settings.pauseAll}
                    disabled={settings.pauseAll}
                    onValueChange={(v) => updateSetting('shares', v)}
                    trackColor={{ false: '#E0D7C6', true: '#3D3425' }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>

              {/* Controles propios de la comunidad PetFind. */}
              <Text style={styles.groupTitle}>Comunidad PetFind</Text>
              <View style={styles.settingsCard}>
                <View style={styles.settingRow}>
                  <Ionicons name="location-outline" size={22} color="#3D3425" style={styles.rowIcon} />
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.settingTitle}>Mascotas perdidas cerca de ti</Text>
                    <Text style={styles.settingSub}>Avisos dentro de tu perímetro cercano</Text>
                  </View>
                  <Switch
                    value={settings.lostPetsAlerts && !settings.pauseAll}
                    disabled={settings.pauseAll}
                    onValueChange={(v) => updateSetting('lostPetsAlerts', v)}
                    trackColor={{ false: '#E0D7C6', true: '#3D3425' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <View style={styles.rowDivider} />

                <View style={styles.settingRow}>
                  <Ionicons name="paw-outline" size={22} color="#3D3425" style={styles.rowIcon} />
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.settingTitle}>Actualizaciones de adopciones</Text>
                    <Text style={styles.settingSub}>Nuevas mascotas disponibles en tu ciudad</Text>
                  </View>
                  <Switch
                    value={settings.adoptionUpdates && !settings.pauseAll}
                    disabled={settings.pauseAll}
                    onValueChange={(v) => updateSetting('adoptionUpdates', v)}
                    trackColor={{ false: '#E0D7C6', true: '#3D3425' }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>
            </ScrollView>
          </SwipeableLayer>
        )}

        {/* SUBPANTALLA 2: Modo descanso (deslizable hacia la derecha para volver a Ajustes). */}
        {showQuiet && (
          <SwipeableLayer
            ref={quietLayerRef}
            zIndex={3}
            topPadding={topPadding}
            onCloseComplete={() => setShowQuiet(false)}
          >
            <View style={styles.topBar}>
              <TouchableOpacity
                style={styles.circleBtn}
                onPress={() => quietLayerRef.current?.close()}
                activeOpacity={0.75}
              >
                <Ionicons name="chevron-back" size={24} color="#3D3425" />
              </TouchableOpacity>
              <Text style={styles.topBarTitle}>Modo descanso</Text>
              <View style={{ width: 40 }} />
            </View>

            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={{ paddingBottom: bottomPadding + 24 }}
              showsVerticalScrollIndicator={false}
              alwaysBounceVertical={false}
              nestedScrollEnabled
              overScrollMode="never"
            >
              <View style={styles.settingsCard}>
                <View style={styles.settingRow}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.settingTitle}>Activar Modo descanso</Text>
                    <Text style={styles.settingSub}>
                      Tus notificaciones se silenciarán automáticamente durante el horario que elijas.
                    </Text>
                  </View>
                  <Switch
                    value={settings.quietModeEnabled}
                    onValueChange={(v) => updateSetting('quietModeEnabled', v)}
                    trackColor={{ false: '#E0D7C6', true: '#3D3425' }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>

              <Text style={styles.groupTitle}>Horario de descanso</Text>
              <View style={[styles.settingsCard, !settings.quietModeEnabled && { opacity: 0.55 }]}>
                <View style={styles.timeRow}>
                  <View style={styles.timeLabelWrap}>
                    <Ionicons name="moon-outline" size={20} color="#3D3425" />
                    <Text style={styles.settingTitle}>Hora de inicio</Text>
                  </View>

                  <View style={styles.timeStepper}>
                    <TouchableOpacity
                      style={styles.stepBtn}
                      disabled={!settings.quietModeEnabled}
                      onPress={() => adjustHour('quietStartHour', -1)}
                      activeOpacity={0.75}
                    >
                      <Ionicons name="remove" size={18} color="#3D3425" />
                    </TouchableOpacity>

                    <Text style={styles.timeValue}>{formatHour(settings.quietStartHour)}</Text>

                    <TouchableOpacity
                      style={styles.stepBtn}
                      disabled={!settings.quietModeEnabled}
                      onPress={() => adjustHour('quietStartHour', 1)}
                      activeOpacity={0.75}
                    >
                      <Ionicons name="add" size={18} color="#3D3425" />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.rowDivider} />

                <View style={styles.timeRow}>
                  <View style={styles.timeLabelWrap}>
                    <Ionicons name="sunny-outline" size={20} color="#3D3425" />
                    <Text style={styles.settingTitle}>Hora final</Text>
                  </View>

                  <View style={styles.timeStepper}>
                    <TouchableOpacity
                      style={styles.stepBtn}
                      disabled={!settings.quietModeEnabled}
                      onPress={() => adjustHour('quietEndHour', -1)}
                      activeOpacity={0.75}
                    >
                      <Ionicons name="remove" size={18} color="#3D3425" />
                    </TouchableOpacity>

                    <Text style={styles.timeValue}>{formatHour(settings.quietEndHour)}</Text>

                    <TouchableOpacity
                      style={styles.stepBtn}
                      disabled={!settings.quietModeEnabled}
                      onPress={() => adjustHour('quietEndHour', 1)}
                      activeOpacity={0.75}
                    >
                      <Ionicons name="add" size={18} color="#3D3425" />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              <Text style={styles.quietFootnote}>
                Las notificaciones acumuladas durante tu horario de descanso seguirán apareciendo aquí cuando abras PetFind.
              </Text>
            </ScrollView>
          </SwipeableLayer>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  // Pantalla base sólida en crema oficial (igual que CreatePostSheet, sin transparencias ni destellos).
  baseScreen: {
    flex: 1,
    backgroundColor: '#FFF8DF',
    position: 'relative',
  },
  // Capas deslizables internas para Ajustes y Modo descanso.
  layerWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  },
  animatedLayer: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  },
  dimBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    backgroundColor: '#000000',
  },
  transparentPage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    backgroundColor: 'transparent',
  },
  contentPage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    backgroundColor: '#FFF8DF',
    shadowColor: '#000000',
    shadowOffset: { width: -5, height: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 16,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  // Botón circular blanco con sombra exterior estilo Instagram.
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(61, 52, 37, 0.10)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2B2216',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 5,
  },
  topUsername: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: '#3D3425',
    marginLeft: 12,
  },
  topBarTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#3D3425',
  },
  bellGearWrap: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  miniGearBadge: {
    position: 'absolute',
    bottom: -2,
    right: -4,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#3D3425',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bodyScroll: {
    flex: 1,
    paddingHorizontal: 18,
  },
  pausedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 14,
    gap: 8,
  },
  pausedBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#6E6252',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    paddingVertical: 38,
    paddingHorizontal: 24,
    alignItems: 'center',
    marginTop: 10,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F5EFE0',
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
  listSection: {
    marginTop: 4,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: '#3D3425',
    marginBottom: 10,
  },
  notifCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EFECE6',
    padding: 12,
    marginBottom: 10,
    gap: 12,
  },
  notifAvatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifAvatarHeart: {
    backgroundColor: '#FFEBEE',
  },
  notifMessage: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#3D3425',
    lineHeight: 18,
  },
  notifTime: {
    fontSize: 11.5,
    color: '#8C8275',
    marginTop: 3,
  },
  notifThumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F5EFE0',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F5EFE0',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    padding: 14,
    marginBottom: 16,
    gap: 10,
  },
  infoBannerText: {
    flex: 1,
    fontSize: 12.5,
    color: '#6E6252',
    lineHeight: 18,
  },
  groupTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#8C8275',
    marginTop: 18,
    marginBottom: 8,
    marginLeft: 4,
  },
  settingsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    paddingHorizontal: 14,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  rowIcon: {
    marginRight: 12,
  },
  settingTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#3D3425',
  },
  settingSub: {
    fontSize: 12,
    color: '#8C8275',
    marginTop: 2,
    lineHeight: 17,
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#F2ECE0',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  timeLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  timeStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F5EFE0',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  timeValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#3D3425',
    minWidth: 50,
    textAlign: 'center',
  },
  quietFootnote: {
    fontSize: 12,
    color: '#8C8275',
    lineHeight: 18,
    marginTop: 12,
    paddingHorizontal: 4,
  },
});