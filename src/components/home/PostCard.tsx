// src/components/home/PostCard.tsx
import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons'; // iconos vectoriales
import { COLORS, SPACING, SHADOWS } from '../../config/theme'; // paleta oficial de PetFind

// Plantilla de datos de cada publicación en el muro de Inicio.
export interface PostItem {
  id: string; // identificador único del post
  userName: string; // nombre visible del usuario
  username: string; // @usuario estilo Instagram
  location?: string; // ciudad o parque etiquetado (opcional)
  latitude?: number; // latitud para abrir su mapa individual
  longitude?: number; // longitud para abrir su mapa individual
  avatarUri?: string; // foto de perfil del autor
  hasActiveStory?: boolean; // prende el aro terracota si tiene historia activa
  timeAgo: string; // hace cuánto se publicó
  content: string; // descripción escrita
  imageUrl?: string; // foto de la publicación (opcional)
  likes: number; // total de me gusta
  liked: boolean; // indica si el usuario actual ya dio like
  commentsCount: number; // total de comentarios
  sharesCount: number; // total de veces compartida
  sharedByMe?: boolean; // evita que el mismo usuario farmee compartidos
}

// Funciones y datos que recibe cada tarjeta desde HomeScreen.
interface PostCardProps {
  post: PostItem;
  onPressAuthor: (post: PostItem) => void; // abre el perfil del autor
  onPressLocation: (post: PostItem) => void; // abre el mapa propio de la publicación
  onToggleLike: (postId: string) => void; // suma o quita me gusta
  onComment: (post: PostItem) => void; // abre comentarios
  onShare: (post: PostItem) => void; // abre menú nativo para compartir
}

export const PostCard = ({
  post,
  onPressAuthor,
  onPressLocation,
  onToggleLike,
  onComment,
  onShare,
}: PostCardProps) => {
  return (
    <View style={styles.postCard}>
      {/* Encabezado separado en dos toques: avatar/@usuario van al perfil y la ciudad va al mapa. */}
      <View style={styles.postHeader}>
        {/* Botón del avatar con aro de color cuando el autor tiene historia activa. */}
        <TouchableOpacity onPress={() => onPressAuthor(post)} activeOpacity={0.75}>
          <View style={[styles.avatarRing, post.hasActiveStory && styles.avatarRingStory]}>
            <View style={styles.avatarInner}>
              {Boolean(post.avatarUri) ? (
                <Image source={{ uri: post.avatarUri }} style={styles.avatarImg} resizeMode="cover" />
              ) : (
                <Ionicons name="person" size={18} color="#8C8275" /> // icono por defecto si no hay avatar
              )}
            </View>
          </View>
        </TouchableOpacity>

        {/* Columna con el @usuario arriba y la ciudad etiquetada abajo. */}
        <View style={styles.userInfo}>
          {/* Tocar el nombre de usuario abre su perfil. */}
          <TouchableOpacity onPress={() => onPressAuthor(post)} activeOpacity={0.7}>
            <Text style={styles.usernameText} numberOfLines={1}>
              {post.username}
            </Text>
          </TouchableOpacity>

          {/* Solo aparece si la publicación trae ubicación; tocarlo abre su mapa propio. */}
          {Boolean(post.location) && (
            <TouchableOpacity
              onPress={() => onPressLocation(post)} // abre PostLocationMapModal
              activeOpacity={0.65}
              style={styles.locationTap}
            >
              <Text style={styles.locationText} numberOfLines={1}>
                {post.location}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Fotografía principal en proporción 4:3 para evitar recortes arriba o abajo. */}
      {Boolean(post.imageUrl) && (
        <Image source={{ uri: post.imageUrl }} style={styles.postImage} resizeMode="cover" />
      )}

      {/* Barra de interacciones limpia (sin botón de guardar): solo Me gusta, Comentarios y Compartir. */}
      <View style={styles.actionsBar}>
        {/* Botón de Me gusta: cambia a corazón rojo relleno cuando liked es true. */}
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => onToggleLike(post.id)}
          activeOpacity={0.7}
        >
          <Ionicons
            name={post.liked ? 'heart' : 'heart-outline'}
            size={24}
            color={post.liked ? '#E53935' : '#3D3425'}
          />
          {/* Muestra el contador solo cuando tiene al menos 1 me gusta. */}
          {post.likes > 0 && (
            <Text style={[styles.actionCount, post.liked && { color: '#E53935' }]}>
              {post.likes}
            </Text>
          )}
        </TouchableOpacity>

        {/* Botón de Comentarios con su contador al lado. */}
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => onComment(post)}
          activeOpacity={0.7}
        >
          <Ionicons name="chatbubble-outline" size={22} color="#3D3425" />
          {post.commentsCount > 0 && (
            <Text style={styles.actionCount}>{post.commentsCount}</Text>
          )}
        </TouchableOpacity>

        {/* Botón de Compartir con avión de papel y contador protegido contra farmeo. */}
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => onShare(post)}
          activeOpacity={0.7}
        >
          <Ionicons name="paper-plane-outline" size={22} color="#3D3425" />
          {post.sharesCount > 0 && (
            <Text style={styles.actionCount}>{post.sharesCount}</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Bloque inferior con @usuario en negrita pegado a la descripción y la marca de tiempo. */}
      <View style={styles.captionBlock}>
        {post.content.length > 0 && (
          <Text style={styles.captionText}>
            {/* Nombre de usuario tocable en negrita al inicio de la descripción. */}
            <Text style={styles.captionUser} onPress={() => onPressAuthor(post)}>
              {post.username}{' '}
            </Text>
            {post.content}
          </Text>
        )}
        <Text style={styles.timeAgoText}>{post.timeAgo}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  // Tarjeta blanca de cada publicación con borde suave y sombra ligera.
  postCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: SPACING.lg,
    marginVertical: SPACING.sm,
    borderRadius: 18,
    overflow: 'hidden', // recorta la foto para respetar las esquinas redondeadas
    borderWidth: 1,
    borderColor: '#EFECE6',
    ...SHADOWS.card,
  },
  // Fila superior con foto circular del autor, @usuario y ciudad.
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  avatarRing: {
    width: 42,
    height: 42,
    borderRadius: 21,
    padding: 2,
    borderWidth: 1.5,
    borderColor: '#E8DFCE', // aro neutro cuando no tiene historia
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarRingStory: {
    borderWidth: 2.5,
    borderColor: '#D97736', // aro terracota cuando el autor tiene historia activa
  },
  avatarInner: {
    width: '100%',
    height: '100%',
    borderRadius: 19,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  userInfo: {
    flex: 1,
    marginLeft: 10,
    alignItems: 'flex-start', // ajusta el toque al tamaño exacto de cada texto
  },
  usernameText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3D3425',
  },
  locationTap: {
    marginTop: 1,
  },
  locationText: {
    fontSize: 11.5,
    color: '#6E6252',
    fontWeight: '500',
  },
  // Imagen principal ocupando el 100% del ancho con proporción 4:3.
  postImage: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: '#F5EFE0',
  },
  // Fila de acciones con los 3 iconos (Me gusta, Comentarios y Compartir).
  actionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18, // separación pareja entre los 3 botones
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 6,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5, // espacio entre el icono y su número
  },
  actionCount: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3D3425',
  },
  // Pie de foto con descripción y tiempo de publicación.
  captionBlock: {
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  captionText: {
    fontSize: 13.5,
    color: '#3D3425',
    lineHeight: 19,
  },
  captionUser: {
    fontWeight: '700',
    color: '#3D3425',
  },
  timeAgoText: {
    fontSize: 11,
    color: '#8C8275',
    marginTop: 5,
  },
});