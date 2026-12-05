// src/components/shared/PhotoPickerField.tsx
import React, { useState, useEffect, useRef } from 'react'; // hooks para estados, carga inicial y paginación
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Modal,
  FlatList,
  Dimensions,
  Platform,
  Linking,
} from 'react-native'; // componentes nativos, FlatList para la cuadrícula y Linking para abrir ajustes
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // protege la Isla Dinámica en iOS y barra superior en Android
import { Ionicons } from '@expo/vector-icons'; // iconos vectoriales
import * as ImagePicker from 'expo-image-picker'; // abre la cámara nativa solicitando permisos oficiales
import * as MediaLibrary from 'expo-media-library'; // lee directamente las fotografías almacenadas en el dispositivo

const { width: SCREEN_WIDTH } = Dimensions.get('window'); // ancho de pantalla para dividir en 3 columnas exactas
const GRID_GAP = 2;
const TILE_WIDTH = (SCREEN_WIDTH - GRID_GAP * 2) / 3;
const TILE_HEIGHT = TILE_WIDTH * 1.35;

// Tipo propio compatible con cualquier versión de expo-media-library
interface GalleryAsset {
  id: string;
  uri: string;
}

// Abre la cámara o galería nativa solicitando los permisos oficiales del sistema operativo
export const pickImageNative = async (
  source: 'gallery' | 'camera',
  aspect: [number, number] = [4, 3]
): Promise<string | null> => {
  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    Alert.alert(
      'Permiso necesario',
      source === 'camera'
        ? 'PetFind necesita acceso a tu cámara para tomar fotografías.'
        : 'PetFind necesita acceso a tu galería para elegir fotografías.'
    );
    return null;
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'], // limita la selección únicamente a imágenes
    allowsEditing: source === 'camera', // evita doble recorte al elegir fotos ya existentes
    aspect,
    quality: 0.75, // comprime al 75% para subir rápido a Firebase Storage
    cameraType: ImagePicker.CameraType.back, // abre la cámara trasera por defecto (sin efecto espejo)
  };

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);

  if (!result.canceled && result.assets.length > 0) {
    return result.assets[0].uri;
  }
  return null;
};

type GalleryTile =
  | { id: 'camera-tile'; isCamera: true }
  | { id: string; isCamera: false; asset: GalleryAsset };

// Miniatura individual: en Android pinta al instante y en iOS resuelve localUri (incluso fotos en iCloud) sin bloquear el resto
const GalleryPhotoTile = React.memo(
  ({ asset, onSelect }: { asset: GalleryAsset; onSelect: (uri: string) => void }) => {
    const [displayUri, setDisplayUri] = useState<string | null>(
      Platform.OS === 'android' ? asset.uri : null
    );

    useEffect(() => {
      if (Platform.OS !== 'ios') return; // Android ya entrega rutas file:// listas para <Image>
      let active = true;

      const resolveIosPhoto = async () => {
        try {
          // Primero intenta obtener la ruta local inmediata si la foto ya está en el iPhone
          let info = await MediaLibrary.getAssetInfoAsync(asset.id, {
            shouldDownloadFromNetwork: false,
          });

          // Si la foto está en iCloud ("Optimizar almacenamiento"), la solicita automáticamente
          if (!info.localUri) {
            info = await MediaLibrary.getAssetInfoAsync(asset.id, {
              shouldDownloadFromNetwork: true,
            });
          }

          if (active && info.localUri) {
            setDisplayUri(info.localUri);
          }
        } catch {
          // Si una foto puntual falla, no detiene la carga de las demás miniaturas
        }
      };

      resolveIosPhoto();
      return () => {
        active = false;
      };
    }, [asset.id]);

    // Al tocar la foto envía la ruta lista; si aún estaba resolviendo en iOS, la obtiene al momento
    const handlePress = async () => {
      if (displayUri) {
        onSelect(displayUri);
        return;
      }
      try {
        const info = await MediaLibrary.getAssetInfoAsync(asset.id, {
          shouldDownloadFromNetwork: true,
        });
        onSelect(info.localUri || asset.uri);
      } catch {
        onSelect(asset.uri);
      }
    };

    return (
      <TouchableOpacity style={styles.photoTile} onPress={handlePress} activeOpacity={0.85}>
        {Boolean(displayUri) ? (
          <Image source={{ uri: displayUri! }} style={styles.photoTileImg} resizeMode="cover" />
        ) : (
          <View style={styles.photoPlaceholder} />
        )}
      </TouchableOpacity>
    );
  }
);

interface MediaGalleryModalProps {
  visible: boolean;
  title?: string;
  onClose: () => void;
  onPhotoSelected: (uri: string) => void;
}

// Cuadrícula de 3 columnas estilo Instagram: primer cuadro Cámara + todas las fotos del teléfono con scroll infinito
export const MediaGalleryModal = ({
  visible,
  title = 'Seleccionar foto',
  onClose,
  onPhotoSelected,
}: MediaGalleryModalProps) => {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 16);
  const bottomPadding = Math.max(insets.bottom, 16);

  const [photos, setPhotos] = useState<GalleryTile[]>([{ id: 'camera-tile', isCamera: true }]);
  const [loading, setLoading] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  // Referencias para paginar la galería de 24 en 24 fotos conforme el usuario baja el scroll
  const endCursorRef = useRef<string | undefined>(undefined);
  const hasNextPageRef = useRef(true);
  const isFetchingMoreRef = useRef(false);

  // Solicita permiso nativo y carga el primer lote de 24 fotografías recientes
  const loadInitialPhotos = async () => {
    setLoading(true);
    setPermissionDenied(false);
    endCursorRef.current = undefined;
    hasNextPageRef.current = true;

    try {
      let perm = await MediaLibrary.getPermissionsAsync();
      const alreadyAllowed = perm.granted || perm.accessPrivileges === 'limited';

      if (!alreadyAllowed) {
        perm = await MediaLibrary.requestPermissionsAsync(); // pide acceso oficial a la fototeca
      }

      const hasAccess = perm.granted || perm.accessPrivileges === 'limited';
      if (!hasAccess) {
        setPermissionDenied(true);
        setPhotos([{ id: 'camera-tile', isCamera: true }]);
        return;
      }

      const result = await MediaLibrary.getAssetsAsync({
        first: 24,
        mediaType: ['photo'] as any,
        sortBy: ['creationTime'] as any, // ordena de la más reciente a la más antigua
      });

      endCursorRef.current = result.endCursor;
      hasNextPageRef.current = result.hasNextPage;

      const tiles: GalleryTile[] = result.assets.map((asset: any) => ({
        id: asset.id,
        isCamera: false,
        asset: { id: asset.id, uri: asset.uri },
      }));
      setPhotos([{ id: 'camera-tile', isCamera: true }, ...tiles]);
    } catch (err) {
      console.warn('Error cargando galería:', err);
      setPhotos([{ id: 'camera-tile', isCamera: true }]);
    } finally {
      setLoading(false);
    }
  };

  // Carga las siguientes 24 fotos automáticamente al bajar en la cuadrícula
  const loadMorePhotos = async () => {
    if (!hasNextPageRef.current || isFetchingMoreRef.current || !endCursorRef.current) return;
    isFetchingMoreRef.current = true;

    try {
      const result = await MediaLibrary.getAssetsAsync({
        first: 24,
        after: endCursorRef.current,
        mediaType: ['photo'] as any,
        sortBy: ['creationTime'] as any,
      });

      endCursorRef.current = result.endCursor;
      hasNextPageRef.current = result.hasNextPage;

      const moreTiles: GalleryTile[] = result.assets.map((asset: any) => ({
        id: asset.id,
        isCamera: false,
        asset: { id: asset.id, uri: asset.uri },
      }));
      setPhotos((prev) => [...prev, ...moreTiles]);
    } catch {
      // Detiene la carga adicional si ocurre un error de lectura
    } finally {
      isFetchingMoreRef.current = false;
    }
  };

  useEffect(() => {
    if (visible) {
      loadInitialPhotos();
    }
  }, [visible]);

  // Abre la cámara nativa desde el primer cuadro de la cuadrícula
  const handleOpenCamera = async () => {
    const uri = await pickImageNative('camera', [4, 3]);
    if (uri) onPhotoSelected(uri);
  };

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={[styles.galleryScreen, { paddingTop: topPadding }]}>
        {/* Encabezado limpio estilo Instagram: X a la izquierda y título centrado */}
        <View style={styles.galleryHeader}>
          <TouchableOpacity onPress={onClose} style={styles.galleryCloseBtn} activeOpacity={0.7}>
            <Ionicons name="close" size={28} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.galleryTitle}>{title}</Text>
          <View style={styles.headerRightSlot}>
            {loading && <ActivityIndicator size="small" color="#FFFFFF" />}
          </View>
        </View>

        {/* Cuadrícula de 3 columnas: primer cuadro Cámara y luego tus fotos recientes */}
        <FlatList
          data={photos}
          keyExtractor={(item) => item.id}
          numColumns={3}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={{ paddingBottom: bottomPadding + 20 }}
          showsVerticalScrollIndicator={false}
          onEndReached={loadMorePhotos}
          onEndReachedThreshold={0.5}
          initialNumToRender={15}
          maxToRenderPerBatch={12}
          windowSize={5}
          renderItem={({ item }) => {
            if (item.isCamera) {
              return (
                <TouchableOpacity
                  style={styles.cameraTile}
                  onPress={handleOpenCamera}
                  activeOpacity={0.8}
                >
                  <Ionicons name="camera" size={32} color="#FFFFFF" />
                </TouchableOpacity>
              );
            }

            return <GalleryPhotoTile asset={item.asset} onSelect={onPhotoSelected} />;
          }}
          ListFooterComponent={
            permissionDenied ? (
              <View style={styles.permissionBox}>
                <Text style={styles.permissionText}>
                  Permite el acceso a tus fotos para ver tu galería aquí.
                </Text>
                <TouchableOpacity
                  style={styles.permissionBtn}
                  onPress={() => Linking.openSettings()}
                  activeOpacity={0.8}
                >
                  <Text style={styles.permissionBtnText}>Permitir acceso</Text>
                </TouchableOpacity>
              </View>
            ) : undefined
          }
        />
      </View>
    </Modal>
  );
};

interface PhotoPickerFieldProps {
  imageUri: string | null;
  onImageSelected: (uri: string) => void;
  onRemove: () => void;
  label?: string;
}

// Campo reutilizable para formularios (Publicación, Reportes, Adopción) con proporción 4:3 fija
export const PhotoPickerField = ({
  imageUri,
  onImageSelected,
  onRemove,
  label = 'Fotografía',
}: PhotoPickerFieldProps) => {
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [openingCamera, setOpeningCamera] = useState(false);

  const handleCameraPress = async () => {
    if (openingCamera) return;
    setOpeningCamera(true);
    try {
      const uri = await pickImageNative('camera', [4, 3]);
      if (uri) onImageSelected(uri);
    } finally {
      setOpeningCamera(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>

      {/* Si ya eligió foto la muestra en proporción 4:3 exacta (idéntica a PostCard) */}
      {Boolean(imageUri) ? (
        <View style={styles.previewBox}>
          <Image source={{ uri: imageUri! }} style={styles.previewImage} resizeMode="cover" />
          <TouchableOpacity style={styles.removeBtn} onPress={onRemove} activeOpacity={0.8}>
            <Ionicons name="close" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.row}>
          <TouchableOpacity
            style={styles.pickerBtn}
            onPress={() => setGalleryOpen(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="images-outline" size={22} color="#3D3425" />
            <Text style={styles.pickerText}>Galería</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.pickerBtn}
            onPress={handleCameraPress}
            activeOpacity={0.8}
            disabled={openingCamera}
          >
            {openingCamera ? (
              <ActivityIndicator size="small" color="#3D3425" />
            ) : (
              <Ionicons name="camera-outline" size={22} color="#3D3425" />
            )}
            <Text style={styles.pickerText}>Cámara</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Cuadrícula instantánea al tocar Galería en publicaciones */}
      <MediaGalleryModal
        visible={galleryOpen}
        title="Elegir fotografía"
        onClose={() => setGalleryOpen(false)}
        onPhotoSelected={(uri) => {
          setGalleryOpen(false);
          onImageSelected(uri);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3D3425',
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  pickerBtn: {
    flex: 1,
    height: 78,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#C2A649',
    backgroundColor: '#FAF6EB',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  pickerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3D3425',
  },
  previewBox: {
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 14,
    backgroundColor: '#E8DFCE',
  },
  removeBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  galleryScreen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  galleryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  galleryCloseBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  galleryTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  headerRightSlot: {
    width: 40,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  gridRow: {
    gap: GRID_GAP,
    marginBottom: GRID_GAP,
  },
  cameraTile: {
    width: TILE_WIDTH,
    height: TILE_HEIGHT,
    backgroundColor: '#222222',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoTile: {
    width: TILE_WIDTH,
    height: TILE_HEIGHT,
    backgroundColor: '#1C1C1E',
  },
  photoPlaceholder: {
    flex: 1,
    backgroundColor: '#1C1C1E',
  },
  photoTileImg: {
    width: '100%',
    height: '100%',
  },
  permissionBox: {
    padding: 28,
    alignItems: 'center',
    gap: 14,
  },
  permissionText: {
    color: '#BBBBBB',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  permissionBtn: {
    backgroundColor: '#FFF8DF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  permissionBtnText: {
    color: '#3D3425',
    fontSize: 14,
    fontWeight: '700',
  },
});