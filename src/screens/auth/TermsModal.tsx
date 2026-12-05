// src/components/auth/TermsModal.tsx
import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // protege márgenes del notch y barra inferior
import { Ionicons } from '@expo/vector-icons'; // iconos vectoriales

interface TermsModalProps {
  visible: boolean;
  onAccept: () => void; // se ejecuta solo cuando el usuario llegó al final y tocó Aceptar
  onClose: () => void;
}

export const TermsModal = ({ visible, onAccept, onClose }: TermsModalProps) => {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 24);
  const bottomPadding = Math.max(insets.bottom, 20);

  // Bloquea el botón de aceptar hasta que el usuario recorre todo el texto.
  const [hasReachedBottom, setHasReachedBottom] = useState(false);

  // Reinicia el bloqueo cada vez que se vuelve a abrir el modal.
  useEffect(() => {
    if (visible) setHasReachedBottom(false);
  }, [visible]);

  // Detecta cuando el scroll llega a los últimos 28px del documento legal.
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (hasReachedBottom) return;
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const isBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 28;
    if (isBottom) {
      setHasReachedBottom(true);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.screen, { paddingTop: topPadding, paddingBottom: bottomPadding }]}>
        {/* Barra superior con título y botón para cerrar. */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Términos y Condiciones</Text>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.75}>
            <Ionicons name="close" size={22} color="#3D3425" />
          </TouchableOpacity>
        </View>

        {/* Aviso informativo que cambia a verde cuando el usuario llega hasta abajo. */}
        <View style={[styles.hintBanner, hasReachedBottom && styles.hintBannerReady]}>
          <Ionicons
            name={hasReachedBottom ? 'checkmark-circle' : 'arrow-down-circle-outline'}
            size={18}
            color={hasReachedBottom ? '#2E7D32' : '#8C7A5B'}
          />
          <Text style={[styles.hintText, hasReachedBottom && styles.hintTextReady]}>
            {hasReachedBottom
              ? 'Lectura completada. Ya puedes aceptar y continuar.'
              : 'Desliza hasta el final del documento para habilitar el botón de continuar.'}
          </Text>
        </View>

        {/* Contenido legal de PetFind con detección continua de scroll. */}
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator
          scrollEventThrottle={16}
          onScroll={handleScroll}
        >
          <Text style={styles.sectionTitle}>1. Aceptación de los términos</Text>
          <Text style={styles.paragraph}>
            Al crear una cuenta o iniciar sesión en PetFind, aceptas cumplir estos Términos y
            Condiciones de uso, así como nuestras políticas comunitarias enfocadas en el cuidado,
            búsqueda y adopción responsable de mascotas.
          </Text>

          <Text style={styles.sectionTitle}>2. Cuenta y veracidad de datos</Text>
          <Text style={styles.paragraph}>
            Eres responsable de mantener la confidencialidad de tu correo electrónico, usuario y
            contraseña. Te comprometes a proporcionar información real y actualizada, especialmente
            al publicar reportes de mascotas perdidas o en adopción.
          </Text>

          <Text style={styles.sectionTitle}>3. Publicaciones y contenido de usuarios</Text>
          <Text style={styles.paragraph}>
            Las fotografías, historias y comentarios que compartas deben ser respetuosos y estar
            relacionados con la comunidad animal. Queda estrictamente prohibido publicar contenido
            ofensivo, fraudulento, maltrato animal, venta ilegal de especies o datos falsos de
            emergencia.
          </Text>

          <Text style={styles.sectionTitle}>4. Ubicación y alertas cercanas</Text>
          <Text style={styles.paragraph}>
            PetFind puede utilizar tu ubicación aproximada o la ubicación que marques manualmente
            en el mapa para mostrar alertas de mascotas extraviadas en tu zona. Nunca compartas tu
            domicilio exacto si no lo consideras seguro; utiliza puntos de referencia públicos.
          </Text>

          <Text style={styles.sectionTitle}>5. Privacidad y protección de datos</Text>
          <Text style={styles.paragraph}>
            Tus datos de acceso y perfil se almacenan de forma segura mediante Firebase
            Authentication y Cloud Firestore. Puedes editar tu perfil, configurar la privacidad de
            tus mascotas y administrar tus notificaciones en cualquier momento desde la aplicación.
          </Text>

          <Text style={styles.sectionTitle}>6. Responsabilidad en adopciones y rescates</Text>
          <Text style={styles.paragraph}>
            PetFind funciona como un puente comunitario para conectar personas, rescatistas y
            familias. Cada usuario es responsable de verificar las condiciones de entrega,
            vacunación y seguimiento al concretar una adopción o devolución de mascota.
          </Text>

          <Text style={styles.sectionTitle}>7. Suspensión de cuentas</Text>
          <Text style={styles.paragraph}>
            Nos reservamos el derecho de suspender o eliminar cuentas que incumplan estas normas,
            generen spam o pongan en riesgo la seguridad de los usuarios o de los animales.
          </Text>

          <Text style={styles.endNotice}>
            Última actualización: Noviembre 2026 · Comunidad PetFind.
          </Text>
        </ScrollView>

        {/* Botones inferiores: Cancelar y Aceptar (bloqueado hasta llegar al final). */}
        <View style={styles.footer}>
          <TouchableOpacity style={styles.cancelBtn} onPress={onClose} activeOpacity={0.8}>
            <Text style={styles.cancelBtnText}>Cancelar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.acceptBtn, !hasReachedBottom && styles.acceptBtnDisabled]}
            disabled={!hasReachedBottom}
            onPress={onAccept}
            activeOpacity={0.85}
          >
            <Text style={styles.acceptBtnText}>Aceptar y continuar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFF8DF',
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#3D3425',
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hintBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F5EFE0',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  hintBannerReady: {
    backgroundColor: '#E8F5E9',
    borderColor: '#C8E6C9',
  },
  hintText: {
    flex: 1,
    fontSize: 12.5,
    color: '#6E6252',
    fontWeight: '600',
  },
  hintTextReady: {
    color: '#2E7D32',
  },
  scrollArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8DFCE',
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 28,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#3D3425',
    marginTop: 12,
    marginBottom: 6,
  },
  paragraph: {
    fontSize: 13.5,
    color: '#5C5142',
    lineHeight: 21,
  },
  endNotice: {
    fontSize: 12,
    color: '#8C8275',
    textAlign: 'center',
    marginTop: 22,
    fontStyle: 'italic',
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 14,
  },
  cancelBtn: {
    flex: 0.42,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#F5EFE0',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#3D3425',
    fontSize: 14,
    fontWeight: '700',
  },
  acceptBtn: {
    flex: 0.58,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#3D3425',
    justifyContent: 'center',
    alignItems: 'center',
  },
  acceptBtnDisabled: {
    backgroundColor: '#B8AE9E', // tono apagado mientras no baje hasta el final
  },
  acceptBtnText: {
    color: '#FFF8DF',
    fontSize: 14.5,
    fontWeight: '700',
  },
});