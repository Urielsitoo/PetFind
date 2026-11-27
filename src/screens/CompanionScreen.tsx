// src/screens/CompanionScreen.tsx
import React, { useState } from 'react'; // useState maneja la lista de mascotas, la activa y los modales
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  StatusBar,
  Switch,
  TextInput,
  Alert,
} from 'react-native'; // componentes nativos de interfaz
import { SafeAreaView } from 'react-native-safe-area-context'; // protege márgenes en iPhone y Android
import { Ionicons } from '@expo/vector-icons'; // iconos vectoriales
import { COLORS, SPACING, TYPOGRAPHY, SHADOWS } from '../config/theme'; // paleta oficial de PetFind
import { BottomSheet } from '../components/shared/BottomSheet'; // hoja deslizable que cierra al tocar fuera
import { MediaGalleryModal, pickImageNative } from '../components/shared/PhotoPickerField'; // galería y cámara nativas
import {
  RegisteredPet,
  VaccineInfo,
  buildAppliedVaccineRecord,
  getTodayFormatted,
} from '../components/companion/companionData';
import { PetRegistrationModal } from '../components/companion/PetRegistrationModal';

export const CompanionScreen = () => {
  // Arreglo de mascotas registradas (permite tener varios perros y gatos a la vez)
  const [pets, setPets] = useState<RegisteredPet[]>([]);
  const [activePetId, setActivePetId] = useState<string | null>(null);

  // Controladores de modales y hojas deslizables
  const [registrationVisible, setRegistrationVisible] = useState(false);
  const [editingPet, setEditingPet] = useState<RegisteredPet | null>(null);
  const [photoSheetVisible, setPhotoSheetVisible] = useState(false);
  const [galleryModalVisible, setGalleryModalVisible] = useState(false);

  // Hoja de registro de vacuna pendiente (exige fecha real y veterinaria para evitar toques falsos)
  const [vaccineToRegister, setVaccineToRegister] = useState<VaccineInfo | null>(null);
  const [vaccineDateInput, setVaccineDateInput] = useState('');
  const [vaccineClinicInput, setVaccineClinicInput] = useState('');

  // Mascota actualmente seleccionada en la barra superior
  const activePet = pets.find((p) => p.id === activePetId) || pets[0] || null;

  // Abre el modal en modo "Nueva mascota" (campos vacíos)
  const handleOpenNewPet = () => {
    setEditingPet(null);
    setRegistrationVisible(true);
  };

  // Abre el modal en modo "Editar mascota actual"
  const handleOpenEditPet = () => {
    if (!activePet) return;
    setEditingPet(activePet);
    setRegistrationVisible(true);
  };

  // Guarda una mascota nueva en el arreglo o actualiza la que estaba en edición
  const handleSavePet = (savedPet: RegisteredPet, isEdit: boolean) => {
    if (isEdit) {
      setPets((prev) => prev.map((p) => (p.id === savedPet.id ? savedPet : p)));
    } else {
      setPets((prev) => [...prev, savedPet]);
    }
    setActivePetId(savedPet.id);
  };

  // Actualiza la foto real de la mascota activa
  const handleSetCustomPhoto = (uri: string) => {
    if (!activePet) return;
    setPets((prev) =>
      prev.map((p) => (p.id === activePet.id ? { ...p, customPhotoUri: uri } : p))
    );
  };

  const handleTakeRealPhoto = async () => {
    setPhotoSheetVisible(false);
    setTimeout(async () => {
      const uri = await pickImageNative('camera', [1, 1]);
      if (uri) handleSetCustomPhoto(uri);
    }, 280);
  };

  const handleOpenGallery = () => {
    setPhotoSheetVisible(false);
    setTimeout(() => setGalleryModalVisible(true), 280);
  };

  // Activa o desactiva un recordatorio de horario de comida (solo notificación programada)
  const handleToggleFeedingTime = (scheduleId: string) => {
    if (!activePet) return;
    setPets((prev) =>
      prev.map((p) =>
        p.id === activePet.id
          ? {
              ...p,
              feedingSchedule: p.feedingSchedule.map((slot) =>
                slot.id === scheduleId ? { ...slot, enabled: !slot.enabled } : slot
              ),
            }
          : p
      )
    );
  };

  // Abre la hoja para registrar una vacuna pendiente pidiendo fecha real y veterinaria
  const handleOpenVaccineModal = (vaccine: VaccineInfo) => {
    setVaccineToRegister(vaccine);
    setVaccineDateInput(getTodayFormatted());
    setVaccineClinicInput('');
  };

  // Valida fecha y veterinaria antes de mover la vacuna de Pendiente a Al día
  const handleConfirmVaccineRecord = () => {
    if (!activePet || !vaccineToRegister) return;

    const datePattern = /^\d{2}\/\d{2}\/\d{4}$/;
    if (!datePattern.test(vaccineDateInput.trim())) {
      Alert.alert('Fecha inválida', 'Ingresa la fecha en formato DD/MM/AAAA (ej. 22/11/2026).');
      return;
    }

    if (!vaccineClinicInput.trim()) {
      Alert.alert(
        'Falta comprobante de clínica',
        'Escribe el nombre de la veterinaria o médico que aplicó la vacuna.'
      );
      return;
    }

    const newRecord = buildAppliedVaccineRecord(
      vaccineToRegister,
      vaccineDateInput.trim(),
      vaccineClinicInput.trim()
    );

    setPets((prev) =>
      prev.map((p) =>
        p.id === activePet.id
          ? {
              ...p,
              appliedVaccines: [newRecord, ...p.appliedVaccines],
              pendingVaccines: p.pendingVaccines.filter((v) => v.id !== vaccineToRegister.id),
            }
          : p
      )
    );

    setVaccineToRegister(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      {/* Encabezado con botón rápido para agregar otra mascota cuando ya hay al menos una */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Mi Compañero</Text>
          <Text style={styles.headerSubtitle}>Expediente digital, vacunas y recordatorios</Text>
        </View>

        {pets.length > 0 && (
          <TouchableOpacity
            style={styles.addHeaderBtn}
            onPress={handleOpenNewPet}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={18} color={COLORS.white} />
            <Text style={styles.addHeaderBtnText}>Agregar</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {!activePet ? (
          /* Vista de invitación cuando aún no hay ninguna mascota registrada */
          <View style={styles.emptyCard}>
            <View style={styles.credentialPreview}>
              <View style={styles.credentialAvatar}>
                <Ionicons name="paw-outline" size={32} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.credentialTag}>CREDENCIAL PETFIND</Text>
                <Text style={styles.credentialTitle}>Sin mascota registrada</Text>
                <Text style={styles.credentialSub}>Crea el expediente digital de tus compañeros</Text>
              </View>
            </View>

            <View style={styles.benefitsList}>
              <View style={styles.benefitRow}>
                <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.primary} />
                <Text style={styles.benefitText}>Carnet de vacunas diferenciado para perro o gato</Text>
              </View>
              <View style={styles.benefitRow}>
                <Ionicons name="notifications-outline" size={18} color={COLORS.primary} />
                <Text style={styles.benefitText}>Recordatorios diarios de comida y refuerzos anuales</Text>
              </View>
              <View style={styles.benefitRow}>
                <Ionicons name="id-card-outline" size={18} color={COLORS.primary} />
                <Text style={styles.benefitText}>Registra a todos tus perros y gatos en un solo lugar</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleOpenNewPet}
              activeOpacity={0.85}
            >
              <Ionicons name="add" size={20} color={COLORS.white} style={{ marginRight: 6 }} />
              <Text style={styles.primaryButtonText}>Registrar a mi compañero</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Selector horizontal de mascotas para alternar entre varios perros y gatos */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.petSwitcherRow}
            >
              {pets.map((pet) => {
                const isSelected = pet.id === activePet.id;
                return (
                  <TouchableOpacity
                    key={pet.id}
                    style={[styles.petChip, isSelected && styles.petChipActive]}
                    onPress={() => setActivePetId(pet.id)}
                    activeOpacity={0.85}
                  >
                    {pet.customPhotoUri ? (
                      <Image source={{ uri: pet.customPhotoUri }} style={styles.petChipAvatar} />
                    ) : pet.image ? (
                      <Image source={pet.image} style={styles.petChipAvatar} fadeDuration={0} />
                    ) : (
                      <View style={styles.petChipVector}>
                        <Ionicons
                          name="paw"
                          size={14}
                          color={isSelected ? COLORS.primary : COLORS.neutralMedium}
                        />
                      </View>
                    )}
                    <Text
                      style={[styles.petChipText, isSelected && styles.petChipTextActive]}
                      numberOfLines={1}
                    >
                      {pet.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              {/* Botón adicional al final de la barra para sumar otra mascota */}
              <TouchableOpacity
                style={styles.petChipAdd}
                onPress={handleOpenNewPet}
                activeOpacity={0.8}
              >
                <Ionicons name="add" size={18} color={COLORS.primary} />
                <Text style={styles.petChipAddText}>Nueva</Text>
              </TouchableOpacity>
            </ScrollView>

            {/* Credencial de la mascota activa: foto real, ilustración de raza o huella vectorial si es Mestizo */}
            <View style={styles.petCard}>
              <TouchableOpacity
                style={styles.avatarWrapper}
                onPress={() => setPhotoSheetVisible(true)}
                activeOpacity={0.85}
              >
                {activePet.customPhotoUri ? (
                  <Image source={{ uri: activePet.customPhotoUri }} style={styles.petAvatarImage} />
                ) : activePet.image ? (
                  <Image source={activePet.image} style={styles.petAvatarImage} fadeDuration={0} />
                ) : (
                  <View style={styles.mixedAvatarBox}>
                    <Ionicons name="paw" size={48} color={COLORS.primary} />
                  </View>
                )}

                {/* Botón de cámara en esquina para subir la fotografía real */}
                <View style={styles.cameraBadge}>
                  <Ionicons name="camera" size={17} color={COLORS.white} />
                </View>
              </TouchableOpacity>

              {!activePet.customPhotoUri && (
                <Text style={styles.tempAvatarHint}>
                  Toca la cámara para subir la foto real de {activePet.name}
                </Text>
              )}

              <Text style={styles.petName}>{activePet.name}</Text>
              <Text style={styles.petDetails}>
                {activePet.species} • {activePet.breed} • {activePet.age}
              </Text>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={handleOpenEditPet}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="create-outline"
                  size={16}
                  color={COLORS.neutralDark}
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.secondaryButtonText}>Editar datos de {activePet.name}</Text>
              </TouchableOpacity>
            </View>

            {/* Agenda de notificaciones de comida (solo alertas programadas, sin botón manipulable) */}
            <View style={styles.section}>
              <View style={styles.sectionTitleRow}>
                <Ionicons name="notifications-outline" size={20} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>Recordatorios de Comida</Text>
              </View>
              <Text style={styles.sectionHelper}>
                Activa los horarios en los que deseas recibir un aviso para alimentar a {activePet.name}.
              </Text>

              {activePet.feedingSchedule.map((slot) => (
                <View key={slot.id} style={styles.feedingRow}>
                  <View>
                    <Text style={styles.feedingLabel}>{slot.label}</Text>
                    <Text style={styles.feedingTime}>{slot.time}</Text>
                  </View>
                  <Switch
                    value={slot.enabled}
                    onValueChange={() => handleToggleFeedingTime(slot.id)}
                    trackColor={{ false: '#E0D7C6', true: COLORS.primary }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              ))}
            </View>

            {/* Carnet de Vacunación con respaldo de fecha y veterinaria */}
            <View style={styles.section}>
              <View style={styles.sectionTitleRow}>
                <Ionicons name="medkit-outline" size={20} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>Carnet de Vacunación</Text>
              </View>

              <View style={styles.vaccineGroupHeader}>
                <Ionicons name="checkmark-circle" size={16} color={COLORS.success} />
                <Text style={[styles.vaccineGroupText, { color: COLORS.success }]}>
                  Vacunas Aplicadas ({activePet.appliedVaccines.length})
                </Text>
              </View>

              {activePet.appliedVaccines.length === 0 ? (
                <Text style={styles.emptyVaccineText}>Ninguna vacuna registrada todavía</Text>
              ) : (
                activePet.appliedVaccines.map((vaccine) => (
                  <View key={vaccine.id} style={styles.vaccineRow}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={styles.vaccineName}>{vaccine.name}</Text>
                      <Text style={styles.vaccineDateMeta}>
                        Aplicada: {vaccine.appliedDate} • Refuerzo: {vaccine.nextDueDate}
                      </Text>
                      {Boolean(vaccine.vetClinic) && (
                        <Text style={styles.vaccineClinicText}>Clínica: {vaccine.vetClinic}</Text>
                      )}
                    </View>
                    <View style={[styles.badge, styles.badgeOk]}>
                      <Text style={styles.textOk}>Al día</Text>
                    </View>
                  </View>
                ))
              )}

              <View style={[styles.vaccineGroupHeader, { marginTop: SPACING.md }]}>
                <Ionicons name="time-outline" size={16} color={COLORS.danger} />
                <Text style={[styles.vaccineGroupText, { color: COLORS.danger }]}>
                  Vacunas Pendientes ({activePet.pendingVaccines.length})
                </Text>
              </View>

              {activePet.pendingVaccines.length === 0 ? (
                <Text style={styles.emptyVaccineText}>Todas las vacunas del esquema están completas</Text>
              ) : (
                activePet.pendingVaccines.map((vaccine) => (
                  <View key={vaccine.id} style={styles.vaccineRow}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={styles.vaccineName}>{vaccine.name}</Text>
                      <Text style={styles.vaccineDateMeta}>
                        Refuerzo cada {vaccine.intervalMonths} meses
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.badge, styles.badgePending]}
                      onPress={() => handleOpenVaccineModal(vaccine)}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.textPending}>Registrar</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Modal modular para registrar una mascota nueva o editar la seleccionada */}
      <PetRegistrationModal
        visible={registrationVisible}
        editingPet={editingPet}
        onClose={() => setRegistrationVisible(false)}
        onSave={handleSavePet}
      />

      {/* Hoja para registrar una vacuna pendiente con fecha y veterinaria obligatorias */}
      <BottomSheet
        visible={vaccineToRegister !== null}
        onClose={() => setVaccineToRegister(null)}
        title="Registrar vacuna aplicada"
      >
        {vaccineToRegister && (
          <View>
            <Text style={styles.sheetVaccineTitle}>{vaccineToRegister.name}</Text>
            <Text style={styles.sheetVaccineSub}>
              Ingresa los datos de tu cartilla veterinaria para calcular automáticamente el próximo refuerzo.
            </Text>

            <Text style={styles.sheetInputLabel}>Fecha de aplicación (DD/MM/AAAA)</Text>
            <TextInput
              style={styles.sheetInput}
              placeholder="Ej. 22/11/2026"
              placeholderTextColor={COLORS.neutralMedium}
              value={vaccineDateInput}
              onChangeText={setVaccineDateInput}
            />

            <Text style={styles.sheetInputLabel}>Veterinaria o médico responsable</Text>
            <TextInput
              style={styles.sheetInput}
              placeholder="Ej. Veterinaria San Francisco"
              placeholderTextColor={COLORS.neutralMedium}
              value={vaccineClinicInput}
              onChangeText={setVaccineClinicInput}
            />

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleConfirmVaccineRecord}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryButtonText}>Guardar en carnet</Text>
            </TouchableOpacity>
          </View>
        )}
      </BottomSheet>

      {/* Hoja deslizable para cambiar la fotografía real de la mascota activa */}
      <BottomSheet
        visible={photoSheetVisible}
        onClose={() => setPhotoSheetVisible(false)}
        title="Foto de tu compañero"
      >
        <TouchableOpacity style={styles.photoOption} onPress={handleOpenGallery} activeOpacity={0.75}>
          <View style={styles.photoOptionIcon}>
            <Ionicons name="images-outline" size={20} color={COLORS.primary} />
          </View>
          <Text style={styles.photoOptionText}>Elegir de la galería</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.photoOption} onPress={handleTakeRealPhoto} activeOpacity={0.75}>
          <View style={styles.photoOptionIcon}>
            <Ionicons name="camera-outline" size={20} color={COLORS.primary} />
          </View>
          <Text style={styles.photoOptionText}>Tomar foto con la cámara</Text>
        </TouchableOpacity>

        {Boolean(activePet?.customPhotoUri) && (
          <TouchableOpacity
            style={styles.photoOption}
            onPress={() => {
              if (!activePet) return;
              setPets((prev) =>
                prev.map((p) => (p.id === activePet.id ? { ...p, customPhotoUri: undefined } : p))
              );
              setPhotoSheetVisible(false);
            }}
            activeOpacity={0.75}
          >
            <View style={[styles.photoOptionIcon, { backgroundColor: '#FFEBEE' }]}>
              <Ionicons name="refresh-outline" size={20} color={COLORS.danger} />
            </View>
            <Text style={[styles.photoOptionText, { color: COLORS.danger }]}>
              Quitar fotografía actual
            </Text>
          </TouchableOpacity>
        )}
      </BottomSheet>

      {/* Cuadrícula de galería para elegir foto real */}
      <MediaGalleryModal
        visible={galleryModalVisible}
        title="Foto de tu compañero"
        onClose={() => setGalleryModalVisible(false)}
        onPhotoSelected={(uri) => {
          setGalleryModalVisible(false);
          handleSetCustomPhoto(uri);
        }}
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.neutralLight,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.neutralDark,
  },
  headerSubtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neutralMedium,
    marginTop: 2,
  },
  addHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 12,
    gap: 4,
  },
  addHeaderBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingBottom: 110,
  },
  petSwitcherRow: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    gap: 10,
  },
  petChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 14,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: COLORS.neutralLight,
    gap: 8,
  },
  petChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  petChipAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  petChipVector: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.secondaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  petChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.neutralDark,
    maxWidth: 110,
  },
  petChipTextActive: {
    color: COLORS.white,
  },
  petChipAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.secondaryLight,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.primary,
    gap: 4,
  },
  petChipAddText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    margin: SPACING.lg,
    padding: SPACING.lg,
    borderRadius: 20,
    ...SHADOWS.card,
  },
  credentialPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.secondaryLight,
    padding: SPACING.md,
    borderRadius: 14,
    marginBottom: SPACING.md,
    gap: 12,
  },
  credentialAvatar: {
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  credentialTag: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
    letterSpacing: 0.8,
  },
  credentialTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.neutralDark,
    marginTop: 2,
  },
  credentialSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neutralMedium,
    marginTop: 2,
  },
  benefitsList: {
    gap: 10,
    marginBottom: SPACING.lg,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  benefitText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neutralDark,
    flex: 1,
  },
  petCard: {
    backgroundColor: COLORS.white,
    margin: SPACING.lg,
    padding: SPACING.lg,
    borderRadius: 18,
    alignItems: 'center',
    ...SHADOWS.card,
  },
  avatarWrapper: {
    position: 'relative',
    marginBottom: 8,
  },
  petAvatarImage: {
    width: 126,
    height: 126,
    borderRadius: 22,
    resizeMode: 'cover',
    backgroundColor: COLORS.secondaryLight,
  },
  mixedAvatarBox: {
    width: 126,
    height: 126,
    borderRadius: 22,
    backgroundColor: COLORS.secondaryLight,
    borderWidth: 2,
    borderColor: COLORS.neutralLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: -6,
    right: -6,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    borderWidth: 3,
    borderColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tempAvatarHint: {
    fontSize: 11,
    color: COLORS.neutralMedium,
    marginBottom: 6,
    textAlign: 'center',
  },
  petName: {
    ...TYPOGRAPHY.h1,
    color: COLORS.neutralDark,
  },
  petDetails: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neutralMedium,
    marginTop: 2,
    marginBottom: SPACING.md,
  },
  primaryButton: {
    width: '100%',
    height: 48,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryButtonText: {
    ...TYPOGRAPHY.h3,
    color: COLORS.white,
  },
  secondaryButton: {
    width: '100%',
    height: 42,
    backgroundColor: COLORS.secondaryLight,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryButtonText: {
    ...TYPOGRAPHY.body,
    color: COLORS.neutralDark,
    fontWeight: '600',
  },
  section: {
    backgroundColor: COLORS.white,
    marginHorizontal: SPACING.lg,
    padding: SPACING.lg,
    borderRadius: 18,
    marginBottom: SPACING.lg,
    ...SHADOWS.card,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  sectionTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.neutralDark,
  },
  sectionHelper: {
    fontSize: 12,
    color: COLORS.neutralMedium,
    marginBottom: SPACING.sm,
    lineHeight: 17,
  },
  feedingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.neutralLight,
  },
  feedingLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.neutralDark,
  },
  feedingTime: {
    fontSize: 12,
    color: COLORS.neutralMedium,
    marginTop: 1,
  },
  vaccineGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: SPACING.xs,
    marginBottom: 4,
  },
  vaccineGroupText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
  },
  emptyVaccineText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neutralMedium,
    marginVertical: 4,
  },
  vaccineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.neutralLight,
  },
  vaccineName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.neutralDark,
  },
  vaccineDateMeta: {
    fontSize: 11,
    color: COLORS.neutralMedium,
    marginTop: 2,
  },
  vaccineClinicText: {
    fontSize: 11,
    color: COLORS.primary,
    fontWeight: '600',
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  badgeOk: {
    backgroundColor: '#E8F5E9',
  },
  badgePending: {
    backgroundColor: '#FFEBEE',
  },
  textOk: {
    ...TYPOGRAPHY.caption,
    color: COLORS.success,
    fontWeight: '700',
  },
  textPending: {
    ...TYPOGRAPHY.caption,
    color: COLORS.danger,
    fontWeight: '700',
  },
  sheetVaccineTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.neutralDark,
    marginBottom: 4,
  },
  sheetVaccineSub: {
    fontSize: 12,
    color: COLORS.neutralMedium,
    marginBottom: 14,
    lineHeight: 17,
  },
  sheetInputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.neutralDark,
    marginBottom: 6,
  },
  sheetInput: {
    height: 44,
    borderWidth: 1,
    borderColor: COLORS.neutralLight,
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: COLORS.background,
    fontSize: 14,
    color: COLORS.neutralDark,
    marginBottom: 14,
  },
  photoOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    gap: 12,
  },
  photoOptionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.secondaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoOptionText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.neutralDark,
  },
});