// src/components/home/StoryModals.tsx
import React, { useState, useRef, useEffect } from 'react'; // hooks de estado, referencias y animaciones
import {
  View,
  Text,
  Image,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  Animated,
  PanResponder,
  Platform,
  Pressable,
  Keyboard,
  Alert,
} from 'react-native'; // componentes nativos y gestos táctiles
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // protege la Isla Dinámica en iOS
import { Ionicons } from '@expo/vector-icons'; // iconos vectoriales
import { MediaGalleryModal } from '../shared/PhotoPickerField'; // cuadrícula compartida de 3 columnas con Cámara + fotos reales

export const STORY_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas en milisegundos para la caducidad automática

// Guarda posición, escala y ángulo de inclinación de texto o emoji sobre la historia
export interface OverlayTransform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

// Estructura de datos de una historia publicada
export interface StoryItem {
  id: string;
  uid?: string; // identificador del usuario dueño de la historia (para permiso individual de borrado)
  userName: string;
  imageUri: string;
  createdAt: number; // marca de tiempo para caducar automáticamente a las 24 horas
  overlayText?: string;
  textTransform?: OverlayTransform;
  overlayEmoji?: string;
  overlayFeeling?: string;
  emojiTransform?: OverlayTransform;
  viewed: boolean; // false = aro activo, true = aro gris al final
  liked: boolean; // true = corazón vectorial relleno en gris
  isOwn?: boolean;
}

// Catálogo de emojis con estado de ánimo en 2 columnas
const FEELING_EMOJIS = [
  { emoji: '🙂', label: 'feliz' },
  { emoji: '😇', label: 'bendecido' },
  { emoji: '🥰', label: 'amado' },
  { emoji: '😔', label: 'triste' },
  { emoji: '😘', label: 'encantador' },
  { emoji: '😃', label: 'agradecido' },
  { emoji: '🤩', label: 'entusiasmado' },
  { emoji: '😍', label: 'enamorado' },
  { emoji: '🤪', label: 'loco' },
  { emoji: '😌', label: 'complacido' },
  { emoji: '😊', label: 'dichoso' },
  { emoji: '😁', label: 'fantástico' },
  { emoji: '😎', label: 'tranquilo' },
  { emoji: '🥳', label: 'festivo' },
  { emoji: '🐾', label: 'con mi mascota' },
  { emoji: '🐶', label: 'paseando' },
  { emoji: '🐱', label: 'en casa' },
  { emoji: '❤️', label: 'contento' },
];

interface StoryGalleryModalProps {
  visible: boolean;
  onClose: () => void;
  onPhotoSelected: (uri: string) => void;
}

// Reutiliza la cuadrícula instantánea compartida con el título "Agregar a historia"
export const StoryGalleryModal = ({ visible, onClose, onPhotoSelected }: StoryGalleryModalProps) => {
  return (
    <MediaGalleryModal
      visible={visible}
      title="Agregar a historia"
      onClose={onClose}
      onPhotoSelected={onPhotoSelected}
    />
  );
};

interface DraggableItemProps {
  transform: OverlayTransform;
  selected: boolean;
  onSelect: () => void;
  onChange: (next: OverlayTransform) => void;
  onDragStatusChange: (dragging: boolean, overTrash: boolean) => void;
  onDropInTrash: () => void;
  trashThresholdY: number;
  children: React.ReactNode;
}

// Permite arrastrar texto o emojis con 1 dedo y eliminarlos al soltarlos en la basura
const DraggableItem = ({
  transform,
  selected,
  onSelect,
  onChange,
  onDragStatusChange,
  onDropInTrash,
  trashThresholdY,
  children,
}: DraggableItemProps) => {
  const latestTransform = useRef(transform);
  latestTransform.current = transform;

  const thresholdRef = useRef(trashThresholdY);
  thresholdRef.current = trashThresholdY;

  const onDropRef = useRef(onDropInTrash);
  onDropRef.current = onDropInTrash;

  const onDragStatusRef = useRef(onDragStatusChange);
  onDragStatusRef.current = onDragStatusChange;

  const startPos = useRef({ x: 0, y: 0 });

  // Captura 1 dedo para mover; 2 pulgares pasan al lienzo para agrandar y rotar
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (evt) => evt.nativeEvent.touches.length === 1,
      onMoveShouldSetPanResponder: (evt) => evt.nativeEvent.touches.length === 1,
      onPanResponderGrant: () => {
        onSelect();
        startPos.current = { x: latestTransform.current.x, y: latestTransform.current.y };
        onDragStatusRef.current(true, false);
      },
      onPanResponderMove: (evt, gesture) => {
        if (evt.nativeEvent.touches.length !== 1) return;
        const nextX = startPos.current.x + gesture.dx;
        const nextY = startPos.current.y + gesture.dy;
        const isOverTrash = nextY > thresholdRef.current;

        onDragStatusRef.current(true, isOverTrash);
        onChange({ ...latestTransform.current, x: nextX, y: nextY });
      },
      onPanResponderRelease: () => {
        const droppedInTrash = latestTransform.current.y > thresholdRef.current;
        onDragStatusRef.current(false, false);
        if (droppedInTrash) onDropRef.current();
      },
      onPanResponderTerminate: () => {
        onDragStatusRef.current(false, false);
      },
    })
  ).current;

  return (
    <View
      {...panResponder.panHandlers}
      style={[
        styles.draggableBase,
        selected && styles.draggableSelected,
        {
          transform: [
            { translateX: transform.x },
            { translateY: transform.y },
            { scale: transform.scale },
            { rotate: `${transform.rotation}deg` },
          ],
        },
      ]}
    >
      {children}
    </View>
  );
};

interface StoryEditorModalProps {
  visible: boolean;
  imageUri: string | null;
  onClose: () => void;
  onShare: (data: {
    overlayText?: string;
    textTransform?: OverlayTransform;
    overlayEmoji?: string;
    overlayFeeling?: string;
    emojiTransform?: OverlayTransform;
  }) => void;
}

// Editor de historia: texto flotante sin recuadro negro, emojis en 2 columnas y zoom/rotación con 2 pulgares
export const StoryEditorModal = ({ visible, imageUri, onClose, onShare }: StoryEditorModalProps) => {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 16);
  const bottomPadding = Math.max(insets.bottom, 16);

  const [canvasHeight, setCanvasHeight] = useState(520);

  const [storyText, setStoryText] = useState('');
  const [textTransform, setTextTransform] = useState<OverlayTransform>({ x: 0, y: -40, scale: 1, rotation: 0 });
  const [isTypingText, setIsTypingText] = useState(false);
  const [tempText, setTempText] = useState('');

  const [selectedFeeling, setSelectedFeeling] = useState<{ emoji: string; label: string } | null>(null);
  const [emojiTransform, setEmojiTransform] = useState<OverlayTransform>({ x: 0, y: 60, scale: 1, rotation: 0 });
  const [emojiDrawerOpen, setEmojiDrawerOpen] = useState(false);
  const [emojiSearch, setEmojiSearch] = useState('');

  const [activeTarget, setActiveTarget] = useState<'text' | 'emoji' | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isOverTrash, setIsOverTrash] = useState(false);

  const activeTargetRef = useRef<'text' | 'emoji' | null>(null);
  activeTargetRef.current = activeTarget;

  const textTransformRef = useRef(textTransform);
  textTransformRef.current = textTransform;

  const emojiTransformRef = useRef(emojiTransform);
  emojiTransformRef.current = emojiTransform;

  const hasTextRef = useRef(false);
  hasTextRef.current = storyText.length > 0;

  const hasEmojiRef = useRef(false);
  hasEmojiRef.current = selectedFeeling !== null;

  const pinchStart = useRef<{
    target: 'text' | 'emoji';
    dist: number;
    angle: number;
    scale: number;
    rotation: number;
  } | null>(null);

  // Gestor de 2 pulgares para agrandar, achicar e inclinar el texto o emoji activo
  const canvasPinchResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponderCapture: (evt) => evt.nativeEvent.touches.length === 2,
      onMoveShouldSetPanResponderCapture: (evt) => evt.nativeEvent.touches.length === 2,
      onPanResponderGrant: (evt) => {
        const touches = evt.nativeEvent.touches;
        if (touches.length !== 2) return;

        let target = activeTargetRef.current;
        if (!target) {
          if (hasTextRef.current) target = 'text';
          else if (hasEmojiRef.current) target = 'emoji';
        }
        if (!target) return;

        setActiveTarget(target);
        const dx = touches[1].pageX - touches[0].pageX;
        const dy = touches[1].pageY - touches[0].pageY;
        const base = target === 'text' ? textTransformRef.current : emojiTransformRef.current;

        pinchStart.current = {
          target,
          dist: Math.hypot(dx, dy),
          angle: (Math.atan2(dy, dx) * 180) / Math.PI,
          scale: base.scale,
          rotation: base.rotation,
        };
      },
      onPanResponderMove: (evt) => {
        const touches = evt.nativeEvent.touches;
        if (touches.length !== 2 || !pinchStart.current) return;

        const dx = touches[1].pageX - touches[0].pageX;
        const dy = touches[1].pageY - touches[0].pageY;
        const currentDist = Math.hypot(dx, dy);
        const currentAngle = (Math.atan2(dy, dx) * 180) / Math.PI;

        const scaleRatio = currentDist / Math.max(pinchStart.current.dist, 1);
        const nextScale = Math.min(3.0, Math.max(0.45, pinchStart.current.scale * scaleRatio));
        const nextRotation = pinchStart.current.rotation + (currentAngle - pinchStart.current.angle);

        if (pinchStart.current.target === 'text') {
          setTextTransform((prev) => ({ ...prev, scale: nextScale, rotation: nextRotation }));
        } else {
          setEmojiTransform((prev) => ({ ...prev, scale: nextScale, rotation: nextRotation }));
        }
      },
      onPanResponderRelease: () => {
        pinchStart.current = null;
      },
      onPanResponderTerminate: () => {
        pinchStart.current = null;
      },
    })
  ).current;

  useEffect(() => {
    if (visible) {
      setStoryText('');
      setTextTransform({ x: 0, y: -40, scale: 1, rotation: 0 });
      setSelectedFeeling(null);
      setEmojiTransform({ x: 0, y: 60, scale: 1, rotation: 0 });
      setActiveTarget(null);
      setIsDragging(false);
      setIsOverTrash(false);
      setIsTypingText(false);
      setEmojiDrawerOpen(false);
      setEmojiSearch('');
    }
  }, [visible]);

  const handleStartTyping = () => {
    setTempText(storyText);
    setEmojiDrawerOpen(false);
    setIsTypingText(true);
  };

  const handleConfirmText = () => {
    Keyboard.dismiss();
    const cleaned = tempText.trim();
    setStoryText(cleaned);
    setIsTypingText(false);
    if (cleaned) setActiveTarget('text');
  };

  const deleteTarget = (target: 'text' | 'emoji' | null) => {
    if (target === 'text') setStoryText('');
    if (target === 'emoji') setSelectedFeeling(null);
    setActiveTarget(null);
    setIsDragging(false);
    setIsOverTrash(false);
  };

  const filteredFeelings = FEELING_EMOJIS.filter((item) =>
    item.label.toLowerCase().includes(emojiSearch.toLowerCase().trim())
  );

  const handlePublish = () => {
    onShare({
      overlayText: storyText || undefined,
      textTransform: storyText ? textTransform : undefined,
      overlayEmoji: selectedFeeling?.emoji,
      overlayFeeling: selectedFeeling?.label,
      emojiTransform: selectedFeeling ? emojiTransform : undefined,
    });
  };

  const trashThresholdY = canvasHeight * 0.34;

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={[styles.fullScreen, { paddingTop: topPadding, paddingBottom: bottomPadding }]}>
        {/* Barra superior: al escribir muestra "Listo" a la derecha */}
        {isTypingText ? (
          <View style={styles.topBar}>
            <View style={{ width: 40 }} />
            <TouchableOpacity onPress={handleConfirmText} activeOpacity={0.7}>
              <Text style={styles.igDoneText}>Listo</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.topBar}>
            <TouchableOpacity onPress={onClose} style={styles.circleTopBtn} activeOpacity={0.75}>
              <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ width: 40 }} />
          </View>
        )}

        {/* Lienzo central de la foto con soporte de 2 pulgares */}
        <View
          {...canvasPinchResponder.panHandlers}
          style={styles.canvas}
          onLayout={(e) => setCanvasHeight(e.nativeEvent.layout.height)}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setActiveTarget(null)}>
            {Boolean(imageUri) && (
              <Image source={{ uri: imageUri! }} style={styles.fullImage} resizeMode="cover" />
            )}
          </Pressable>

          {/* Escritura completamente transparente directamente sobre la foto */}
          {isTypingText && (
            <View style={styles.igTextOverlay} pointerEvents="box-none">
              <View style={styles.igTextSafeHalf}>
                <TextInput
                  style={styles.igTextInput}
                  placeholder="Escribe algo..."
                  placeholderTextColor="rgba(255,255,255,0.65)"
                  value={tempText}
                  onChangeText={setTempText}
                  multiline
                  autoFocus
                  maxLength={80}
                />
              </View>
            </View>
          )}

          {/* Texto libre movible y escalable sin fondos negros */}
          {!isTypingText && storyText.length > 0 && (
            <DraggableItem
              transform={textTransform}
              selected={activeTarget === 'text'}
              onSelect={() => setActiveTarget('text')}
              onChange={setTextTransform}
              onDragStatusChange={(dragging, overTrash) => {
                setIsDragging(dragging);
                setIsOverTrash(overTrash);
              }}
              onDropInTrash={() => deleteTarget('text')}
              trashThresholdY={trashThresholdY}
            >
              <Text style={styles.canvasText}>{storyText}</Text>
            </DraggableItem>
          )}

          {/* Emoji libre movible y escalable */}
          {!isTypingText && selectedFeeling !== null && (
            <DraggableItem
              transform={emojiTransform}
              selected={activeTarget === 'emoji'}
              onSelect={() => setActiveTarget('emoji')}
              onChange={setEmojiTransform}
              onDragStatusChange={(dragging, overTrash) => {
                setIsDragging(dragging);
                setIsOverTrash(overTrash);
              }}
              onDropInTrash={() => deleteTarget('emoji')}
              trashThresholdY={trashThresholdY}
            >
              <View style={styles.canvasFeelingPill}>
                <Text style={styles.canvasEmoji}>{selectedFeeling.emoji}</Text>
                <Text style={styles.canvasFeelingLabel}>{selectedFeeling.label}</Text>
              </View>
            </DraggableItem>
          )}

          {/* Botón flotante de basura para eliminar texto o emoji en edición */}
          {!isTypingText && (activeTarget !== null || isDragging) && (
            <TouchableOpacity
              style={[styles.trashCircleBtn, isOverTrash && styles.trashCircleBtnActive]}
              onPress={() => deleteTarget(activeTarget)}
              activeOpacity={0.8}
            >
              <Ionicons name="trash-outline" size={isOverTrash ? 26 : 22} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>

        {/* Barra inferior: Texto, Emojis y Compartir */}
        {!isTypingText && (
          <View style={styles.bottomToolsRow}>
            <View style={styles.leftTools}>
              <TouchableOpacity style={styles.toolItem} onPress={handleStartTyping} activeOpacity={0.8}>
                <View style={styles.toolCircle}>
                  <Text style={styles.toolAaText}>Aa</Text>
                </View>
                <Text style={styles.toolLabel}>Texto</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.toolItem}
                onPress={() => setEmojiDrawerOpen(true)}
                activeOpacity={0.8}
              >
                <View style={styles.toolCircle}>
                  <Ionicons name="happy-outline" size={24} color="#FFFFFF" />
                </View>
                <Text style={styles.toolLabel}>Emojis</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.shareBtn} onPress={handlePublish} activeOpacity={0.85}>
              <Text style={styles.shareBtnText}>Compartir</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Panel inferior de Emojis en 2 columnas con buscador */}
        {emojiDrawerOpen && (
          <View style={styles.emojiDrawerOverlay}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setEmojiDrawerOpen(false)} />
            <View style={[styles.emojiDrawerSheet, { paddingBottom: bottomPadding }]}>
              <View style={styles.drawerHandle} />

              <View style={styles.drawerHeader}>
                <TouchableOpacity onPress={() => setEmojiDrawerOpen(false)} style={styles.drawerBackBtn}>
                  <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
                </TouchableOpacity>

                <View style={styles.drawerSearchBox}>
                  <Ionicons name="search" size={17} color="#9E9E9E" />
                  <TextInput
                    style={styles.drawerSearchInput}
                    placeholder="¿Cómo te sientes?"
                    placeholderTextColor="#9E9E9E"
                    value={emojiSearch}
                    onChangeText={setEmojiSearch}
                  />
                </View>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <View style={styles.emojiGrid}>
                  {filteredFeelings.map((item) => (
                    <TouchableOpacity
                      key={item.label}
                      style={styles.feelingItem}
                      onPress={() => {
                        setSelectedFeeling(item);
                        setEmojiDrawerOpen(false);
                        setActiveTarget('emoji');
                      }}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.feelingEmoji}>{item.emoji}</Text>
                      <Text style={styles.feelingLabel} numberOfLines={1}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
};

interface StoryViewerModalProps {
  stories: StoryItem[];
  currentIndex: number | null;
  currentUid: string; // UID del usuario autenticado para validar quién puede borrar la historia
  onChangeIndex: (nextIndex: number | null) => void;
  onMarkViewed: (storyId: string) => void;
  onToggleLike: (story: StoryItem) => void;
  onDeleteOwn: (storyId: string) => void;
}

// Visor manual de historias: sin avance automático, toque a la derecha/izquierda y deslizar hacia abajo para cerrar
export const StoryViewerModal = ({
  stories,
  currentIndex,
  currentUid,
  onChangeIndex,
  onMarkViewed,
  onToggleLike,
  onDeleteOwn,
}: StoryViewerModalProps) => {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 16);
  const bottomPadding = Math.max(insets.bottom, 16);

  // Valor animado para acompañar el gesto de deslizar hacia abajo al cerrar
  const translateY = useRef(new Animated.Value(0)).current;
  const currentStory = currentIndex !== null ? stories[currentIndex] : null;

  // Marca como vista la historia actual al abrirla o cambiar de índice
  useEffect(() => {
    translateY.setValue(0);
    if (currentStory && !currentStory.viewed) {
      onMarkViewed(currentStory.id);
    }
  }, [currentIndex, currentStory?.id]);

  // Cierra el visor manualmente
  const handleClose = () => {
    if (currentStory) onMarkViewed(currentStory.id);
    translateY.setValue(0);
    onChangeIndex(null);
  };

  // Referencia actualizada para que el PanResponder siempre ejecute el cierre actual
  const handleCloseRef = useRef(handleClose);
  handleCloseRef.current = handleClose;

  // Avanza a la siguiente historia con un toque a la derecha (o cierra si es la última)
  const goToNext = () => {
    if (currentIndex === null || !currentStory) return;
    onMarkViewed(currentStory.id);

    if (currentIndex + 1 < stories.length) {
      onChangeIndex(currentIndex + 1);
    } else {
      handleClose();
    }
  };

  // Retrocede a la historia anterior con un toque a la izquierda (o cierra si es la primera)
  const goToPrev = () => {
    if (currentIndex === null) return;
    if (currentIndex > 0) {
      onChangeIndex(currentIndex - 1);
    } else {
      handleClose();
    }
  };

  // Gesto de deslizar hacia abajo sobre el visor para cerrar la historia
  const swipeDownResponder = useRef(
    PanResponder.create({
      // Solo toma el gesto si el usuario arrastra verticalmente hacia abajo (sin bloquear los toques a los lados)
      onMoveShouldSetPanResponder: (_, gesture) =>
        gesture.dy > 14 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderMove: (_, gesture) => {
        if (gesture.dy > 0) {
          translateY.setValue(gesture.dy);
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy > 80 || gesture.vy > 0.6) {
          handleCloseRef.current();
        } else {
          // Si no bajó lo suficiente, regresa suavemente a su lugar
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  // Solo el dueño de esta historia (mismo UID) puede ver el botón de eliminar
  const isOwner = Boolean(
    currentStory && (currentStory.uid ? currentStory.uid === currentUid : currentStory.isOwn)
  );

  // Confirma antes de eliminar la historia propia
  const handleConfirmDelete = () => {
    if (!currentStory || !isOwner) return;
    Alert.alert('Eliminar historia', '¿Seguro que deseas eliminar tu historia?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          onDeleteOwn(currentStory.id);
          onChangeIndex(null);
        },
      },
    ]);
  };

  return (
    <Modal visible={currentStory !== null} animationType="fade" statusBarTranslucent onRequestClose={handleClose}>
      <Animated.View
        {...swipeDownResponder.panHandlers}
        style={[
          styles.fullScreen,
          { paddingTop: topPadding, paddingBottom: bottomPadding, transform: [{ translateY }] },
        ]}
      >
        {currentStory && (
          <>
            {/* Indicadores estáticos de posición (sin barra automática) */}
            <View style={styles.progressRow}>
              {stories.map((item, idx) => (
                <View key={item.id} style={styles.progressTrack}>
                  {idx <= (currentIndex ?? 0) && (
                    <View style={[styles.progressFill, { width: '100%' }]} />
                  )}
                </View>
              ))}
            </View>

            {/* Encabezado con nombre del autor, botón de basura (solo dueño) y botón cerrar */}
            <View style={styles.topBar}>
              <Text style={styles.topTitle}>{currentStory.userName}</Text>
              <View style={styles.viewerActions}>
                {isOwner && (
                  <TouchableOpacity
                    onPress={handleConfirmDelete}
                    style={styles.circleTopBtn}
                    activeOpacity={0.75}
                  >
                    <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={handleClose} style={styles.circleTopBtn} activeOpacity={0.75}>
                  <Ionicons name="close" size={24} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Lienzo de la foto con zonas táctiles a izquierda y derecha */}
            <View style={styles.canvas}>
              <Image source={{ uri: currentStory.imageUri }} style={styles.fullImage} resizeMode="cover" />

              {/* Zonas invisibles: toque izquierdo retrocede/cierra, toque derecho avanza/cierra */}
              <View style={styles.tapZones}>
                <Pressable style={styles.tapLeft} onPress={goToPrev} />
                <Pressable style={styles.tapRight} onPress={goToNext} />
              </View>

              {Boolean(currentStory.overlayText) && (
                <View
                  pointerEvents="none"
                  style={[
                    styles.draggableBase,
                    {
                      transform: [
                        { translateX: currentStory.textTransform?.x ?? 0 },
                        { translateY: currentStory.textTransform?.y ?? -40 },
                        { scale: currentStory.textTransform?.scale ?? 1 },
                        { rotate: `${currentStory.textTransform?.rotation ?? 0}deg` },
                      ],
                    },
                  ]}
                >
                  <Text style={styles.canvasText}>{currentStory.overlayText}</Text>
                </View>
              )}

              {Boolean(currentStory.overlayEmoji) && (
                <View
                  pointerEvents="none"
                  style={[
                    styles.draggableBase,
                    {
                      transform: [
                        { translateX: currentStory.emojiTransform?.x ?? 0 },
                        { translateY: currentStory.emojiTransform?.y ?? 60 },
                        { scale: currentStory.emojiTransform?.scale ?? 1 },
                        { rotate: `${currentStory.emojiTransform?.rotation ?? 0}deg` },
                      ],
                    },
                  ]}
                >
                  <View style={styles.canvasFeelingPill}>
                    <Text style={styles.canvasEmoji}>{currentStory.overlayEmoji}</Text>
                    {Boolean(currentStory.overlayFeeling) && (
                      <Text style={styles.canvasFeelingLabel}>{currentStory.overlayFeeling}</Text>
                    )}
                  </View>
                </View>
              )}
            </View>

            {/* Barra inferior con indicaciones claras y botón de Me gusta */}
            <View style={styles.viewerBottomBar}>
              <Text style={styles.viewerHint}>
                Toca a los lados para navegar • Desliza abajo para cerrar
              </Text>
              <TouchableOpacity
                style={styles.likeStoryBtn}
                onPress={() => onToggleLike(currentStory)}
                activeOpacity={0.75}
              >
                <Ionicons
                  name={currentStory.liked ? 'heart' : 'heart-outline'}
                  size={28}
                  color={currentStory.liked ? '#9E9E9E' : '#FFFFFF'}
                />
              </TouchableOpacity>
            </View>
          </>
        )}
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  progressRow: {
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  progressTrack: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 8,
    minHeight: 40,
  },
  circleTopBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  igDoneText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  topTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  viewerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  canvas: {
    flex: 1,
    marginHorizontal: 8,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#1C1C1E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  igTextOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
  },
  igTextSafeHalf: {
    width: '100%',
    height: '52%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 22,
    backgroundColor: 'transparent',
  },
  igTextInput: {
    width: '100%',
    color: '#FFFFFF',
    backgroundColor: 'transparent',
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  draggableBase: {
    position: 'absolute',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  draggableSelected: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    backgroundColor: 'transparent',
  },
  canvasText: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  canvasFeelingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 24,
    gap: 8,
  },
  canvasEmoji: {
    fontSize: 28,
  },
  canvasFeelingLabel: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  trashCircleBtn: {
    position: 'absolute',
    bottom: 18,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  trashCircleBtnActive: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E53935',
    borderColor: '#FFFFFF',
  },
  bottomToolsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  leftTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  toolItem: {
    alignItems: 'center',
    gap: 4,
  },
  toolCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  toolAaText: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  toolLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  shareBtn: {
    backgroundColor: '#FFF8DF',
    paddingHorizontal: 24,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
  },
  shareBtnText: {
    color: '#3D3425',
    fontSize: 15,
    fontWeight: '800',
  },
  emojiDrawerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
    elevation: 20,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  emojiDrawerSheet: {
    backgroundColor: '#242526',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 10,
    maxHeight: '72%',
  },
  drawerHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#5A5B5D',
    alignSelf: 'center',
    marginBottom: 14,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  drawerBackBtn: {
    width: 34,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
  },
  drawerSearchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3A3B3C',
    borderRadius: 20,
    paddingHorizontal: 14,
    height: 40,
    gap: 8,
  },
  drawerSearchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingBottom: 16,
  },
  feelingItem: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 8,
    gap: 12,
  },
  feelingEmoji: {
    fontSize: 30,
  },
  feelingLabel: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  tapZones: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    zIndex: 5,
  },
  tapLeft: {
    flex: 1,
  },
  tapRight: {
    flex: 2,
  },
  viewerBottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 10,
  },
  viewerHint: {
    flex: 1,
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 11.5,
  },
  likeStoryBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});