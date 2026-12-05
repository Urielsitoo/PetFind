// src/screens/CompanionScreen.tsx
import React, { useState, useEffect } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { COLORS, SPACING, TYPOGRAPHY, SHADOWS } from '../config/theme';
import { BottomSheet } from '../components/shared/BottomSheet';
import { MediaGalleryModal, pickImageNative } from '../components/shared/PhotoPickerField';
import {
  RegisteredPet,
  VaccineInfo,
  buildAppliedVaccineRecord,
  getTodayFormatted,
} from '../components/companion/companionData';
import { PetRegistrationModal } from '../components/companion/PetRegistrationModal';

// Sugerencias rápidas para el nombre del recordatorio de comida
const MEAL_PRESETS = ['Desayuno', 'Comida', 'Cena', 'Merienda'];

// Convierte un texto como "08:30 AM" a hora, minuto y periodo para el selector
const parseTimeString = (timeStr: string) => {
  const match = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!match) return { hour: 8, minute: 0, period: 'AM' as 'AM' | 'PM' };
  const parsedHour = Math.min(12, Math.max(1, parseInt(match[1], 10)));
  const parsedMin = Math.min(55, Math.max(0, Math.floor(parseInt(match[2], 10) / 5) * 5));
  const parsedPeriod = match[3].toUpperCase() === 'PM' ? 'PM' : 'AM';
  return { hour: parsedHour, minute: parsedMin, period: parsedPeriod as 'AM' | 'PM' };
};

// Da formato "08:00 AM" a la hora seleccionada en el selector universal
const formatTimeString = (hour: number, minute: number, period: 'AM' | 'PM') => {
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return `${hh}:${mm} ${period}`;
};

export const CompanionScreen = () => {
  // Estados principales sincronizados con Firestore
  const [pets, setPets] = useState<RegisteredPet[]>([]);
  const [activePetId, setActivePetId] = useState<string | null>(null);
  const [isPetsPrivate, setIsPetsPrivate] = useState(false);
  const [vetHistory, setVetHistory] = useState<string[]>([]);

  // Estados de modales de registro, edición y fotografía
  const [registrationVisible, setRegistrationVisible] = useState(false);
  const [editingPet, setEditingPet] = useState<RegisteredPet | null>(null);
  const [photoSheetVisible, setPhotoSheetVisible] = useState(false);
  const [galleryModalVisible, setGalleryModalVisible] = useState(false);

  // Estados para el registro de vacunas aplicadas
  const [vaccineToRegister, setVaccineToRegister] = useState<VaccineInfo | null>(null);
  const [vaccineDateInput, setVaccineDateInput] = useState('');
  const [vaccineClinicInput, setVaccineClinicInput] = useState('');

  // Estados para crear o editar un recordatorio de comida personalizado
  const [mealSheetVisible, setMealSheetVisible] = useState(false);
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [mealLabelInput, setMealLabelInput] = useState('Desayuno');
  const [mealHour, setMealHour] = useState(8);
  const [mealMinute, setMealMinute] = useState(0);
  const [mealPeriod, setMealPeriod] = useState<'AM' | 'PM'>('AM');

  // Escucha en tiempo real las mascotas, privacidad e historial de veterinarias del usuario
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const unsub = onSnapshot(doc(db, 'users', uid), (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (Array.isArray(data.pets)) {
        setPets(data.pets);
      }
      if (typeof data.isPetsPrivate === 'boolean') {
        setIsPetsPrivate(data.isPetsPrivate);
      }
      if (Array.isArray(data.vetHistory)) {
        setVetHistory(data.vetHistory);
      }
    });

    return () => unsub();
  }, []);

  // Limpia valores undefined y guarda los cambios en Firestore
  const syncCompanionData = async (fields: Record<string, any>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      const cleanFields = JSON.parse(JSON.stringify(fields));
      await setDoc(doc(db, 'users', uid), cleanFields, { merge: true });
    } catch (e) {
      console.warn('Error sincronizando Mi Compañero en Firestore:', e);
    }
  };

  // Actualiza el estado local de mascotas y lo sincroniza con Firestore
  const updatePetsAndSync = (nextPets: RegisteredPet[]) => {
    setPets(nextPets);
    syncCompanionData({
      pets: nextPets,
      petsCount: nextPets.length,
    });
  };

  // Cambia la privacidad de las mascotas y la guarda en Firestore
  const handleTogglePetsPrivate = (val: boolean) => {
    setIsPetsPrivate(val);
    syncCompanionData({ isPetsPrivate: val });
  };

  // Mascota actualmente seleccionada en la barra superior
  const activePet = pets.find((p) => p.id === activePetId) || pets[0] || null;

  const handleOpenNewPet = () => {
    setEditingPet(null);
    setRegistrationVisible(true);
  };

  const handleOpenEditPet = () => {
    if (!activePet) return;
    setEditingPet(activePet);
    setRegistrationVisible(true);
  };

  const handleSavePet = (savedPet: RegisteredPet, isEdit: boolean) => {
    const nextPets = isEdit
      ? pets.map((p) => (p.id === savedPet.id ? savedPet : p))
      : [...pets, savedPet];
    updatePetsAndSync(nextPets);
    setActivePetId(savedPet.id);
  };

  // Guarda una foto personalizada para la mascota activa
  const handleSetCustomPhoto = (uri: string) => {
    if (!activePet) return;
    const nextPets = pets.map((p) =>
      p.id === activePet.id ? { ...p, customPhotoUri: uri } : p
    );
    updatePetsAndSync(nextPets);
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

  // Activa o desactiva un recordatorio de comida existente
  const handleToggleFeedingTime = (scheduleId: string) => {
    if (!activePet) return;
    const nextPets = pets.map((p) =>
      p.id === activePet.id
        ? {
            ...p,
            feedingSchedule: (p.feedingSchedule || []).map((slot) =>
              slot.id === scheduleId ? { ...slot, enabled: !slot.enabled } : slot
            ),
          }
        : p
    );
    updatePetsAndSync(nextPets);
  };

  // Abre el selector universal para agregar un nuevo horario de comida
  const handleOpenAddMeal = () => {
    setEditingMealId(null);
    setMealLabelInput('Desayuno');
    setMealHour(8);
    setMealMinute(0);
    setMealPeriod('AM');
    setMealSheetVisible(true);
  };

  // Abre el selector universal precargado con los datos de un horario existente
  const handleOpenEditMeal = (slot: { id: string; label: string; time: string }) => {
    const parsed = parseTimeString(slot.time);
    setEditingMealId(slot.id);
    setMealLabelInput(slot.label);
    setMealHour(parsed.hour);
    setMealMinute(parsed.minute);
    setMealPeriod(parsed.period);
    setMealSheetVisible(true);
  };

  // Sube o baja la hora (1 a 12)
  const stepHour = (delta: number) => {
    setMealHour((prev) => {
      const next = prev + delta;
      if (next > 12) return 1;
      if (next < 1) return 12;
      return next;
    });
  };

  // Sube o baja los minutos en intervalos de 5 (00 a 55)
  const stepMinute = (delta: number) => {
    setMealMinute((prev) => {
      const next = prev + delta;
      if (next >= 60) return 0;
      if (next < 0) return 55;
      return next;
    });
  };

  // Guarda el nuevo recordatorio de comida o actualiza el seleccionado
  const handleSaveMealReminder = () => {
    if (!activePet) return;
    const cleanLabel = mealLabelInput.trim() || 'Comida';
    const formattedTime = formatTimeString(mealHour, mealMinute, mealPeriod);
    const currentSchedule = activePet.feedingSchedule || [];

    const nextSchedule = editingMealId
      ? currentSchedule.map((slot) =>
          slot.id === editingMealId
            ? { ...slot, label: cleanLabel, time: formattedTime }
            : slot
        )
      : [
          ...currentSchedule,
          {
            id: `meal-${Date.now()}`,
            label: cleanLabel,
            time: formattedTime,
            enabled: true,
          },
        ];

    const nextPets = pets.map((p) =>
      p.id === activePet.id ? { ...p, feedingSchedule: nextSchedule } : p
    );
    updatePetsAndSync(nextPets);
    setMealSheetVisible(false);
  };

  // Elimina el recordatorio de comida que se está editando
  const handleDeleteMealReminder = () => {
    if (!activePet || !editingMealId) return;
    const nextPets = pets.map((p) =>
      p.id === activePet.id
        ? {
            ...p,
            feedingSchedule: (p.feedingSchedule || []).filter(
              (slot) => slot.id !== editingMealId
            ),
          }
        : p
    );
    updatePetsAndSync(nextPets);
    setMealSheetVisible(false);
  };

  // Abre el modal de vacuna y precarga la última veterinaria del historial
  const handleOpenVaccineModal = (vaccine: VaccineInfo) => {
    setVaccineToRegister(vaccine);
    setVaccineDateInput(getTodayFormatted());
    setVaccineClinicInput(vetHistory.length > 0 ? vetHistory[0] : '');
  };

  // Valida y guarda una vacuna aplicada, actualizando el historial de veterinarias
  const handleConfirmVaccineRecord = () => {
    if (!activePet || !vaccineToRegister) return;

    const datePattern = /^\d{2}\/\d{2}\/\d{4}$/;
    if (!datePattern.test(vaccineDateInput.trim())) {
      Alert.alert('Fecha inválida', 'Ingresa la fecha en formato DD/MM/AAAA (ej. 22/11/2026).');
      return;
    }

    const cleanClinic = vaccineClinicInput.trim();
    if (!cleanClinic) {
      Alert.alert(
        'Falta comprobante de clínica',
        'Escribe el nombre de la veterinaria o médico que aplicó la vacuna.'
      );
      return;
    }

    const newRecord = buildAppliedVaccineRecord(
      vaccineToRegister,
      vaccineDateInput.trim(),
      cleanClinic
    );

    const nextPets = pets.map((p) =>
      p.id === activePet.id
        ? {
            ...p,
            appliedVaccines: [newRecord, ...p.appliedVaccines],
            pendingVaccines: p.pendingVaccines.filter((v) => v.id !== vaccineToRegister.id),
          }
        : p
    );

    // Guarda la veterinaria al principio del historial sin duplicados
    const nextVetHistory = [
      cleanClinic,
      ...vetHistory.filter((c) => c.toLowerCase() !== cleanClinic.toLowerCase()),
    ].slice(0, 10);

    setPets(nextPets);
    setVetHistory(nextVetHistory);
    syncCompanionData({
      pets: nextPets,
      petsCount: nextPets.length,
      vetHistory: nextVetHistory,
    });

    setVaccineToRegister(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle="dark-content" />

      {/* Encabezado superior */}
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
        {/* Control único de privacidad para ocultar mascotas en el perfil */}
        <View style={styles.privacyBanner}>
          <View style={styles.privacyIconCircle}>
            <Ionicons
              name={isPetsPrivate ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={COLORS.primary}
            />
          </View>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.privacyTitle}>Ocultar mis mascotas</Text>
            <Text style={styles.privacySubtitle}>
              {isPetsPrivate
                ? 'Tus mascotas están ocultas para otros usuarios en tu perfil.'
                : 'Otros usuarios pueden ver tus mascotas al visitar tu perfil.'}
            </Text>
          </View>
          <Switch
            value={isPetsPrivate}
            onValueChange={handleTogglePetsPrivate}
            trackColor={{ false: '#E0D7C6', true: COLORS.primary }}
            thumbColor="#FFFFFF"
          />
        </View>

        {!activePet ? (
          // Tarjeta de bienvenida cuando aún no hay mascotas registradas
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
            {/* Selector horizontal de mascotas registradas */}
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

              <TouchableOpacity
                style={styles.petChipAdd}
                onPress={handleOpenNewPet}
                activeOpacity={0.8}
              >
                <Ionicons name="add" size={18} color={COLORS.primary} />
                <Text style={styles.petChipAddText}>Nueva</Text>
              </TouchableOpacity>
            </ScrollView>

            {/* Tarjeta principal con foto y datos básicos de la mascota */}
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

            {/* Sección de Recordatorios de Comida personalizables */}
            <View style={styles.section}>
              <View style={styles.sectionHeaderBetween}>
                <View style={styles.sectionTitleRow}>
                  <Ionicons name="notifications-outline" size={20} color={COLORS.primary} />
                  <Text style={styles.sectionTitle}>Recordatorios de Comida</Text>
                </View>

                <TouchableOpacity
                  style={styles.addMealMiniBtn}
                  onPress={handleOpenAddMeal}
                  activeOpacity={0.8}
                >
                  <Ionicons name="add" size={16} color={COLORS.white} />
                  <Text style={styles.addMealMiniText}>Agregar</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.sectionHelper}>
                Toca cualquier horario para editar la hora o agregar tus propios recordatorios para {activePet.name}.
              </Text>

              {(activePet.feedingSchedule || []).length === 0 ? (
                <Text style={styles.emptyVaccineText}>
                  No hay horarios configurados. Toca "Agregar" para crear uno.
                </Text>
              ) : (
                (activePet.feedingSchedule || []).map((slot) => (
                  <View key={slot.id} style={styles.feedingRow}>
                    <TouchableOpacity
                      style={styles.feedingInfoTouchable}
                      onPress={() => handleOpenEditMeal(slot)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.feedingLabel}>{slot.label}</Text>
                      <View style={styles.feedingTimeRow}>
                        <Ionicons name="time-outline" size={13} color={COLORS.primary} />
                        <Text style={styles.feedingTime}>{slot.time}</Text>
                        <Text style={styles.feedingEditHint}>• Editar</Text>
                      </View>
                    </TouchableOpacity>
                    <Switch
                      value={slot.enabled}
                      onValueChange={() => handleToggleFeedingTime(slot.id)}
                      trackColor={{ false: '#E0D7C6', true: COLORS.primary }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                ))
              )}
            </View>

            {/* Sección de Carnet de Vacunación */}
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

      {/* Modal para registrar o editar datos de la mascota */}
      <PetRegistrationModal
        visible={registrationVisible}
        editingPet={editingPet}
        onClose={() => setRegistrationVisible(false)}
        onSave={handleSavePet}
      />

      {/* BottomSheet universal (iOS/Android) para personalizar horarios de comida */}
      <BottomSheet
        visible={mealSheetVisible}
        onClose={() => setMealSheetVisible(false)}
        title={editingMealId ? 'Editar recordatorio' : 'Nuevo recordatorio de comida'}
      >
        <View>
          <Text style={styles.sheetInputLabel}>Nombre del horario</Text>
          <TextInput
            style={styles.sheetInput}
            placeholder="Ej. Desayuno, Cena, Premio..."
            placeholderTextColor={COLORS.neutralMedium}
            value={mealLabelInput}
            onChangeText={setMealLabelInput}
          />

          {/* Chips rápidos para elegir etiqueta con un toque */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.vetHistoryList}
            style={{ marginBottom: 14 }}
          >
            {MEAL_PRESETS.map((preset) => {
              const selected = mealLabelInput.trim().toLowerCase() === preset.toLowerCase();
              return (
                <TouchableOpacity
                  key={preset}
                  style={[styles.vetChip, selected && styles.vetChipSelected]}
                  onPress={() => setMealLabelInput(preset)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.vetChipText, selected && styles.vetChipTextSelected]}>
                    {preset}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={styles.sheetInputLabel}>Selecciona la hora</Text>
          <View style={styles.timePickerCard}>
            {/* Selector de Hora */}
            <View style={styles.timeColumn}>
              <TouchableOpacity
                style={styles.timeStepBtn}
                onPress={() => stepHour(1)}
                activeOpacity={0.75}
              >
                <Ionicons name="chevron-up" size={22} color={COLORS.primary} />
              </TouchableOpacity>
              <Text style={styles.timeValueText}>{String(mealHour).padStart(2, '0')}</Text>
              <TouchableOpacity
                style={styles.timeStepBtn}
                onPress={() => stepHour(-1)}
                activeOpacity={0.75}
              >
                <Ionicons name="chevron-down" size={22} color={COLORS.primary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.timeColon}>:</Text>

            {/* Selector de Minutos (en pasos de 5) */}
            <View style={styles.timeColumn}>
              <TouchableOpacity
                style={styles.timeStepBtn}
                onPress={() => stepMinute(5)}
                activeOpacity={0.75}
              >
                <Ionicons name="chevron-up" size={22} color={COLORS.primary} />
              </TouchableOpacity>
              <Text style={styles.timeValueText}>{String(mealMinute).padStart(2, '0')}</Text>
              <TouchableOpacity
                style={styles.timeStepBtn}
                onPress={() => stepMinute(-5)}
                activeOpacity={0.75}
              >
                <Ionicons name="chevron-down" size={22} color={COLORS.primary} />
              </TouchableOpacity>
            </View>

            {/* Selector AM / PM */}
            <View style={styles.periodColumn}>
              {(['AM', 'PM'] as const).map((p) => {
                const active = mealPeriod === p;
                return (
                  <TouchableOpacity
                    key={p}
                    style={[styles.periodBtn, active && styles.periodBtnActive]}
                    onPress={() => setMealPeriod(p)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.periodBtnText, active && styles.periodBtnTextActive]}>
                      {p}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleSaveMealReminder}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryButtonText}>
              {editingMealId ? 'Guardar cambios' : 'Guardar recordatorio'}
            </Text>
          </TouchableOpacity>

          {editingMealId && (
            <TouchableOpacity
              style={styles.deleteMealBtn}
              onPress={handleDeleteMealReminder}
              activeOpacity={0.8}
            >
              <Ionicons name="trash-outline" size={17} color={COLORS.danger} />
              <Text style={styles.deleteMealText}>Eliminar este horario</Text>
            </TouchableOpacity>
          )}
        </View>
      </BottomSheet>

      {/* BottomSheet para registrar vacuna aplicada con historial de veterinarias */}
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

            {/* Historial de veterinarias guardadas para seleccionar con un toque */}
            {vetHistory.length > 0 && (
              <View style={styles.vetHistoryBox}>
                <Text style={styles.vetHistoryLabel}>Historial de veterinarias:</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.vetHistoryList}
                >
                  {vetHistory.map((clinic) => {
                    const selected = vaccineClinicInput.trim().toLowerCase() === clinic.toLowerCase();
                    return (
                      <TouchableOpacity
                        key={clinic}
                        style={[styles.vetChip, selected && styles.vetChipSelected]}
                        onPress={() => setVaccineClinicInput(clinic)}
                        activeOpacity={0.8}
                      >
                        <Ionicons
                          name="medical-outline"
                          size={13}
                          color={selected ? COLORS.white : COLORS.primary}
                        />
                        <Text style={[styles.vetChipText, selected && styles.vetChipTextSelected]}>
                          {clinic}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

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

      {/* Opciones para cambiar la foto de la mascota */}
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
              const nextPets = pets.map((p) =>
                p.id === activePet.id ? { ...p, customPhotoUri: undefined } : p
              );
              updatePetsAndSync(nextPets);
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
  privacyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    gap: 12,
    ...SHADOWS.card,
  },
  privacyIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.secondaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  privacyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.neutralDark,
  },
  privacySubtitle: {
    fontSize: 12,
    color: COLORS.neutralMedium,
    marginTop: 2,
    lineHeight: 16,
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
  sectionHeaderBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.neutralDark,
  },
  addMealMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    gap: 3,
  },
  addMealMiniText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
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
  feedingInfoTouchable: {
    flex: 1,
    paddingRight: 10,
  },
  feedingLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.neutralDark,
  },
  feedingTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  feedingTime: {
    fontSize: 12.5,
    color: COLORS.neutralMedium,
    fontWeight: '600',
  },
  feedingEditHint: {
    fontSize: 11.5,
    color: COLORS.primary,
    fontWeight: '600',
  },
  timePickerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.neutralLight,
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginBottom: 16,
    gap: 10,
  },
  timeColumn: {
    alignItems: 'center',
    width: 66,
  },
  timeStepBtn: {
    width: 44,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.neutralLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timeValueText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.neutralDark,
    marginVertical: 6,
  },
  timeColon: {
    fontSize: 26,
    fontWeight: 'bold',
    color: COLORS.neutralDark,
    marginBottom: 4,
  },
  periodColumn: {
    gap: 8,
    marginLeft: 6,
  },
  periodBtn: {
    width: 54,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.neutralLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  periodBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  periodBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.neutralDark,
  },
  periodBtnTextActive: {
    color: COLORS.white,
  },
  deleteMealBtn: {
    marginTop: 10,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFEBEE',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  deleteMealText: {
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: '700',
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
    marginBottom: 12,
  },
  vetHistoryBox: {
    marginBottom: 14,
  },
  vetHistoryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.neutralMedium,
    marginBottom: 6,
  },
  vetHistoryList: {
    gap: 8,
  },
  vetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: COLORS.secondaryLight,
    borderWidth: 1,
    borderColor: COLORS.neutralLight,
  },
  vetChipSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  vetChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.neutralDark,
  },
  vetChipTextSelected: {
    color: COLORS.white,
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