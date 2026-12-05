// src/components/profile/ProfileExtrasModals.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  StyleSheet,
  Modal,
  Platform,
  Share,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // protege márgenes del notch y barra inferior
import { Ionicons } from '@expo/vector-icons'; // iconos vectoriales
import { BottomSheet } from '../shared/BottomSheet'; // hoja deslizable reutilizable
import { pickImageNative } from '../shared/PhotoPickerField'; // selector nativo de cámara y galería

// Plantilla de cada historia destacada que aparece en los círculos del perfil.
export interface HighlightItem {
  id: string; // identificador único
  title: string; // nombre corto debajo del círculo (ej. "Max", "Paseos")
  imageUri: string; // foto de portada y contenido de la destacada
  createdAt: string; // etiqueta de fecha legible
}

interface ProfileQrModalProps {
  visible: boolean;
  fullName: string;
  username: string;
  avatarUri: string | null;
  onClose: () => void;
}

// Temas de color para personalizar la tarjeta del Código QR al tocar el botón superior.
const QR_THEMES = [
  { id: 'cream', bg: '#FFF8DF', accent: '#3D3425', label: 'Crema' },
  { id: 'coffee', bg: '#3D3425', accent: '#FFF8DF', label: 'Café' },
  { id: 'sand', bg: '#F2E6CC', accent: '#6E5028', label: 'Arena' },
];

// Pantalla completa para compartir el perfil con Código QR escaneable estilo Instagram.
export const ProfileQrModal = ({
  visible,
  fullName,
  username,
  avatarUri,
  onClose,
}: ProfileQrModalProps) => {
  const insets = useSafeAreaInsets(); // lee márgenes seguros en iOS y Android
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 24);
  const bottomPadding = Math.max(insets.bottom, 20);

  const [themeIndex, setThemeIndex] = useState(0); // alterna entre los 3 temas de color
  const [qrLoading, setQrLoading] = useState(true); // muestra spinner mientras carga el QR

  const activeTheme = QR_THEMES[themeIndex];
  const profileLink = `https://petfind.app/@${username}`;
  // Genera un código QR real y escaneable en color café oscuro sin requerir librerías nativas extra.
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&color=3D3425&bgcolor=FFFFFF&data=${encodeURIComponent(
    profileLink
  )}`;

  // Abre el menú nativo del celular para enviar el enlace del perfil por WhatsApp u otras apps.
  const handleNativeShare = async () => {
    try {
      await Share.share({
        message: `Sigue a ${fullName} (@${username}) en PetFind: ${profileLink}`,
      });
    } catch {
      Alert.alert('Error', 'No se pudo compartir el perfil en este momento.');
    }
  };

  // Cambia al siguiente color de fondo de la tarjeta QR al tocar el botón central de arriba.
  const handleCycleTheme = () => {
    setThemeIndex((prev) => (prev + 1) % QR_THEMES.length);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide" // sube desde abajo y baja limpiamente al cerrar
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.qrScreen,
          { backgroundColor: activeTheme.bg, paddingTop: topPadding, paddingBottom: bottomPadding },
        ]}
      >
        {/* Barra superior: botón cerrar a la izquierda y botón para cambiar el color al centro. */}
        <View style={styles.qrTopBar}>
          <TouchableOpacity style={styles.circleBtn} onPress={onClose} activeOpacity={0.75}>
            <Ionicons name="close" size={23} color="#3D3425" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.themePillBtn}
            onPress={handleCycleTheme}
            activeOpacity={0.8}
          >
            <Ionicons name="color-palette-outline" size={16} color="#3D3425" />
            <Text style={styles.themePillText}>Color: {activeTheme.label}</Text>
          </TouchableOpacity>

          <View style={{ width: 40 }} />
        </View>

        {/* Tarjeta blanca central con avatar, código QR escaneable y el @usuario abajo. */}
        <View style={styles.qrCardContainer}>
          <View style={styles.qrCard}>
            {/* Foto de perfil pequeña flotando arriba del código QR. */}
            <View style={styles.qrAvatarCircle}>
              {Boolean(avatarUri) ? (
                <Image source={{ uri: avatarUri! }} style={styles.qrAvatarImg} resizeMode="cover" />
              ) : (
                <Ionicons name="paw" size={24} color="#3D3425" />
              )}
            </View>

            {/* Recuadro del código QR real con indicador de carga mientras se descarga la imagen. */}
            <View style={styles.qrImageBox}>
              {qrLoading && (
                <ActivityIndicator
                  size="large"
                  color="#3D3425"
                  style={StyleSheet.absoluteFill}
                />
              )}
              <Image
                source={{ uri: qrImageUrl }}
                style={styles.qrImage}
                resizeMode="contain"
                onLoadEnd={() => setQrLoading(false)}
              />
            </View>

            <Text style={styles.qrUsername}>@{username}</Text>
            <Text style={styles.qrSubtitle}>Escanea para ver este perfil en PetFind</Text>
          </View>
        </View>

        {/* Botones inferiores para compartir el perfil o copiar/enviar el enlace directo. */}
        <View style={styles.qrActionsRow}>
          <TouchableOpacity
            style={styles.qrActionBtn}
            onPress={handleNativeShare}
            activeOpacity={0.85}
          >
            <Ionicons name="share-outline" size={20} color="#3D3425" />
            <Text style={styles.qrActionText}>Compartir perfil</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.qrActionBtn}
            onPress={() =>
              Alert.alert('Enlace del perfil', `Tu enlace directo es:\n${profileLink}`)
            }
            activeOpacity={0.85}
          >
            <Ionicons name="link-outline" size={20} color="#3D3425" />
            <Text style={styles.qrActionText}>Ver enlace</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

interface CreateHighlightSheetProps {
  visible: boolean;
  onClose: () => void;
  onCreate: (item: HighlightItem) => void;
}

// Hoja deslizable para crear una nueva historia destacada con foto de galería y título corto.
export const CreateHighlightSheet = ({
  visible,
  onClose,
  onCreate,
}: CreateHighlightSheetProps) => {
  const [title, setTitle] = useState(''); // nombre corto de la destacada
  const [imageUri, setImageUri] = useState<string | null>(null); // foto elegida de galería

  // Abre la galería nativa con encuadre cuadrado 1:1 para que la portada se vea centrada.
  const handleChoosePhoto = async () => {
    const uri = await pickImageNative('gallery', [1, 1]);
    if (uri) setImageUri(uri);
  };

  // Valida que exista foto, arma el objeto HighlightItem y limpia el formulario.
  const handleSave = () => {
    if (!imageUri) {
      Alert.alert('Falta fotografía', 'Elige una foto de tu galería para crear la destacada.');
      return;
    }

    onCreate({
      id: Date.now().toString(),
      title: title.trim() || 'Destacada',
      imageUri,
      createdAt: 'Hoy',
    });
    setTitle('');
    setImageUri(null);
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Nueva historia destacada">
      {/* Selector circular de portada estilo Instagram. */}
      <TouchableOpacity
        style={styles.highlightPickerWrap}
        onPress={handleChoosePhoto}
        activeOpacity={0.8}
      >
        <View style={styles.highlightPreviewCircle}>
          {Boolean(imageUri) ? (
            <Image source={{ uri: imageUri! }} style={styles.highlightPreviewImg} resizeMode="cover" />
          ) : (
            <Ionicons name="images-outline" size={30} color="#8C7A5B" />
          )}
        </View>
        <Text style={styles.highlightPickerLabel}>
          {imageUri ? 'Cambiar portada' : 'Elegir foto de galería'}
        </Text>
      </TouchableOpacity>

      {/* Campo de texto corto para el título debajo del círculo. */}
      <Text style={styles.inputLabel}>Nombre de la destacada</Text>
      <TextInput
        style={styles.highlightInput}
        placeholder="Ej. Max, Paseos, Recuerdos..."
        placeholderTextColor="#9A8E7D"
        maxLength={18}
        value={title}
        onChangeText={setTitle}
      />

      <TouchableOpacity style={styles.primaryBtn} onPress={handleSave} activeOpacity={0.85}>
        <Text style={styles.primaryBtnText}>Agregar al perfil</Text>
      </TouchableOpacity>
    </BottomSheet>
  );
};

interface HighlightViewerModalProps {
  highlight: HighlightItem | null;
  username: string;
  onClose: () => void;
  onDelete: (id: string) => void;
}

// Visor a pantalla completa cuando el usuario toca cualquiera de sus historias destacadas.
export const HighlightViewerModal = ({
  highlight,
  username,
  onClose,
  onDelete,
}: HighlightViewerModalProps) => {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 24);
  const bottomPadding = Math.max(insets.bottom, 20);

  if (!highlight) return null;

  // Pide confirmación antes de borrar la destacada del perfil.
  const handleConfirmDelete = () => {
    Alert.alert('Eliminar destacada', `¿Deseas eliminar "${highlight.title}" de tu perfil?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          onDelete(highlight.id);
          onClose();
        },
      },
    ]);
  };

  return (
    <Modal visible={Boolean(highlight)} animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.viewerScreen}>
        {/* Imagen principal de la destacada ocupando toda la pantalla. */}
        <Image source={{ uri: highlight.imageUri }} style={styles.viewerImage} resizeMode="cover" />

        {/* Encabezado flotante con barra de progreso llena, título y botón cerrar. */}
        <View style={[styles.viewerTop, { paddingTop: topPadding }]}>
          <View style={styles.viewerProgressBar} />
          <View style={styles.viewerHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.viewerTitle}>{highlight.title}</Text>
              <Text style={styles.viewerMeta}>
                @{username} · {highlight.createdAt}
              </Text>
            </View>

            <TouchableOpacity style={styles.viewerCloseBtn} onPress={onClose} activeOpacity={0.75}>
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Barra inferior con botón discreto para eliminar esta destacada. */}
        <View style={[styles.viewerBottom, { paddingBottom: bottomPadding }]}>
          <TouchableOpacity
            style={styles.deleteHighlightBtn}
            onPress={handleConfirmDelete}
            activeOpacity={0.8}
          >
            <Ionicons name="trash-outline" size={18} color="#FFFFFF" />
            <Text style={styles.deleteHighlightText}>Eliminar destacada</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  // Pantalla completa del Código QR y barra superior con botón de tema.
  qrScreen: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: 'space-between',
  },
  qrTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 5,
  },
  themePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E8DFCE',
  },
  themePillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3D3425',
  },
  // Tarjeta blanca centrada donde vive el código QR escaneable y el @usuario.
  qrCardContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrCard: {
    width: '88%',
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    paddingVertical: 26,
    paddingHorizontal: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    shadowColor: '#2B2216',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 10,
  },
  qrAvatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#F5EFE0',
    borderWidth: 2,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 14,
  },
  qrAvatarImg: {
    width: '100%',
    height: '100%',
  },
  qrImageBox: {
    width: 210,
    height: 210,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  qrImage: {
    width: 204,
    height: 204,
  },
  qrUsername: {
    fontSize: 19,
    fontWeight: '800',
    color: '#3D3425',
    letterSpacing: 0.3,
  },
  qrSubtitle: {
    fontSize: 12.5,
    color: '#8C8275',
    marginTop: 4,
    textAlign: 'center',
  },
  // Botones inferiores de la pantalla QR (Compartir perfil y Ver enlace).
  qrActionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  qrActionBtn: {
    flex: 1,
    height: 50,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  qrActionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3D3425',
  },
  // Estilos del creador de historia destacada.
  highlightPickerWrap: {
    alignItems: 'center',
    marginBottom: 16,
  },
  highlightPreviewCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#F5EFE0',
    borderWidth: 2,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 8,
  },
  highlightPreviewImg: {
    width: '100%',
    height: '100%',
  },
  highlightPickerLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#3D3425',
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3D3425',
    marginBottom: 6,
  },
  highlightInput: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    backgroundColor: '#FFF8DF',
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#3D3425',
    marginBottom: 16,
  },
  primaryBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#3D3425',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  primaryBtnText: {
    color: '#FFF8DF',
    fontSize: 15,
    fontWeight: '700',
  },
  // Estilos del visor a pantalla completa de historias destacadas.
  viewerScreen: {
    flex: 1,
    backgroundColor: '#12100E',
    justifyContent: 'space-between',
  },
  viewerImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  viewerTop: {
    paddingHorizontal: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    paddingBottom: 14,
  },
  viewerProgressBar: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 12,
  },
  viewerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  viewerMeta: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 2,
  },
  viewerCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewerBottom: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  deleteHighlightBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(229, 57, 53, 0.85)',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
  },
  deleteHighlightText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});