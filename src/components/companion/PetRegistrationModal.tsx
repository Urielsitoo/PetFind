// src/components/companion/PetRegistrationModal.tsx
import React, { useState, useEffect } from 'react'; // hooks para pasos del modal y campos del formulario
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Dimensions,
  Image,
  Modal,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from 'react-native'; // componentes nativos de formulario y catálogo visual
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // protege la Isla Dinámica en iOS y barra superior
import { Ionicons } from '@expo/vector-icons'; // iconos vectoriales
import { COLORS, SPACING, TYPOGRAPHY } from '../../config/theme'; // paleta oficial de PetFind
import {
  BreedItem,
  RegisteredPet,
  DOG_BREEDS,
  CAT_BREEDS,
  DOG_VACCINES,
  CAT_VACCINES,
  DEFAULT_FEEDING_SCHEDULE,
  createMixedBreedItem,
  buildAppliedVaccineRecord,
} from './companionData';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - SPACING.lg * 2 - SPACING.md) / 2;

interface PetRegistrationModalProps {
  visible: boolean;
  editingPet: RegisteredPet | null; // null cuando se agrega una mascota nueva; objeto si se edita una existente
  onClose: () => void;
  onSave: (pet: RegisteredPet, isEdit: boolean) => void;
}

export const PetRegistrationModal = ({
  visible,
  editingPet,
  onClose,
  onSave,
}: PetRegistrationModalProps) => {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 14);
  const bottomPadding = Math.max(insets.bottom, 16);

  const [step, setStep] = useState<'form' | 'catalog'>('form');
  const [petName, setPetName] = useState('');
  const [species, setSpecies] = useState<'dog' | 'cat'>('dog');
  const [selectedBreed, setSelectedBreed] = useState<BreedItem | null>(null);
  const [petAge, setPetAge] = useState(''); // almacena únicamente los dígitos de la edad (ej. "2")
  const [appliedVaccineIds, setAppliedVaccineIds] = useState<string[]>([]);

  // Precarga los campos si se está editando una mascota o los limpia si es una mascota nueva
  useEffect(() => {
    if (!visible) return;
    setStep('form');
    if (editingPet) {
      const nextSpecies = editingPet.species === 'Perro' ? 'dog' : 'cat';
      setPetName(editingPet.name);
      setSpecies(nextSpecies);
      setSelectedBreed({
        id: editingPet.isMixed ? `mixed-${nextSpecies}` : 'existing',
        name: editingPet.breed,
        image: editingPet.image,
        isMixed: editingPet.isMixed,
      });
      // Extrae solo los números de la edad guardada (ej. "2 años" -> "2")
      const onlyDigits = String(editingPet.age || '').replace(/[^0-9]/g, '');
      setPetAge(onlyDigits);
      setAppliedVaccineIds(editingPet.appliedVaccines.map((v) => v.id));
    } else {
      setPetName('');
      setSpecies('dog');
      setSelectedBreed(null);
      setPetAge('');
      setAppliedVaccineIds([]);
    }
  }, [visible, editingPet]);

  const currentVaccines = species === 'dog' ? DOG_VACCINES : CAT_VACCINES;

  // Al cambiar entre Perros y Gatos limpia las vacunas marcadas para evitar mezclar esquemas
  const handleSelectSpecies = (nextSpecies: 'dog' | 'cat') => {
    if (nextSpecies !== species) {
      setSpecies(nextSpecies);
      setAppliedVaccineIds([]);
    }
  };

  const toggleVaccine = (vaccineId: string) => {
    setAppliedVaccineIds((prev) =>
      prev.includes(vaccineId) ? prev.filter((id) => id !== vaccineId) : [...prev, vaccineId]
    );
  };

  // Filtra el texto ingresado en Edad para aceptar únicamente dígitos numéricos
  const handleAgeChange = (text: string) => {
    const cleanDigits = text.replace(/[^0-9]/g, '');
    setPetAge(cleanDigits);
  };

  const handleBack = () => {
    if (step === 'catalog') {
      setStep('form');
    } else {
      Keyboard.dismiss();
      onClose();
    }
  };

  // Guarda una mascota nueva o actualiza la mascota en edición conservando sus registros previos
  const handleSave = () => {
    if (!petName.trim() || !selectedBreed) {
      Alert.alert('Datos incompletos', 'Ingresa el nombre de tu mascota y selecciona su raza.');
      return;
    }

    // Formatea automáticamente el número ingresado a "1 año" o "X años"
    const numericAge = parseInt(petAge, 10);
    const formattedAge =
      !isNaN(numericAge) && numericAge > 0
        ? `${numericAge} ${numericAge === 1 ? 'año' : 'años'}`
        : '1 año';

    const appliedRecords = currentVaccines
      .filter((v) => appliedVaccineIds.includes(v.id))
      .map((v) => {
        // Si ya estaba registrada al editar, conserva su fecha y veterinaria original
        const existingRecord = editingPet?.appliedVaccines.find((item) => item.id === v.id);
        return existingRecord || buildAppliedVaccineRecord(v);
      });

    const pendingList = currentVaccines.filter((v) => !appliedVaccineIds.includes(v.id));

    const savedPet: RegisteredPet = {
      id: editingPet?.id || `pet-${Date.now()}`,
      name: petName.trim(),
      species: species === 'dog' ? 'Perro' : 'Gato',
      breed: selectedBreed.name,
      image: selectedBreed.image,
      isMixed: selectedBreed.isMixed,
      customPhotoUri: editingPet?.customPhotoUri,
      age: formattedAge,
      appliedVaccines: appliedRecords,
      pendingVaccines: pendingList,
      feedingSchedule:
        editingPet?.feedingSchedule || DEFAULT_FEEDING_SCHEDULE.map((item) => ({ ...item })),
    };

    Keyboard.dismiss();
    onSave(savedPet, Boolean(editingPet));
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={handleBack}>
      <View style={[styles.modalContainer, { paddingTop: topPadding, paddingBottom: bottomPadding }]}>
        {step === 'form' ? (
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            {/* Encabezado del formulario */}
            <View style={styles.topHeader}>
              <TouchableOpacity onPress={handleBack} style={styles.backBtn} activeOpacity={0.7}>
                <Ionicons name="close" size={24} color={COLORS.neutralDark} />
              </TouchableOpacity>
              <Text style={styles.modalHeaderTitle}>
                {editingPet ? 'Editar Mascota' : 'Nueva Mascota'}
              </Text>
              <View style={{ width: 40 }} />
            </View>

            <ScrollView
              style={{ flex: 1, paddingHorizontal: SPACING.lg }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.inputLabel}>Nombre de la Mascota</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej. Toby, Pelusa, Michi"
                placeholderTextColor={COLORS.neutralMedium}
                value={petName}
                onChangeText={setPetName}
              />

              {/* Selector de especie y raza (incluye Mestizo / Cruza con icono vectorial) */}
              <Text style={styles.inputLabel}>Especie y Raza</Text>
              <TouchableOpacity
                style={styles.selectBreedButton}
                onPress={() => {
                  Keyboard.dismiss();
                  setStep('catalog');
                }}
                activeOpacity={0.75}
              >
                {selectedBreed ? (
                  <View style={styles.selectedBreedRow}>
                    {selectedBreed.image ? (
                      <Image
                        source={selectedBreed.image}
                        style={styles.smallPreviewImage}
                        fadeDuration={0}
                      />
                    ) : (
                      <View style={styles.smallVectorAvatar}>
                        <Ionicons name="paw" size={18} color={COLORS.primary} />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.selectBreedText}>{selectedBreed.name}</Text>
                      <Text style={styles.selectBreedSub}>
                        {species === 'dog' ? 'Perro' : 'Gato'} • Toca para cambiar
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
                  </View>
                ) : (
                  <View style={styles.selectedBreedRow}>
                    <Ionicons
                      name="search-outline"
                      size={18}
                      color={COLORS.primary}
                      style={{ marginRight: 8 }}
                    />
                    <Text style={styles.selectBreedText}>Elegir raza y especie</Text>
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={COLORS.primary}
                      style={{ marginLeft: 'auto' }}
                    />
                  </View>
                )}
              </TouchableOpacity>

              {/* Campo numérico de edad con sufijo automático "año" / "años" */}
              <Text style={styles.inputLabel}>Edad</Text>
              <View style={styles.ageInputContainer}>
                <TextInput
                  style={styles.ageInput}
                  placeholder="Ej. 2"
                  placeholderTextColor={COLORS.neutralMedium}
                  value={petAge}
                  onChangeText={handleAgeChange}
                  keyboardType="number-pad"
                  maxLength={2}
                />
                <View style={styles.ageUnitBadge}>
                  <Text style={styles.ageUnitText}>
                    {petAge === '1' ? 'año' : 'años'}
                  </Text>
                </View>
              </View>

              {/* Esquema de vacunas dinámico según la especie elegida */}
              <Text style={styles.inputLabel}>
                Vacunas ya aplicadas ({species === 'dog' ? 'Esquema Perro' : 'Esquema Gato'})
              </Text>
              <Text style={styles.vaccineHelper}>
                Selecciona solo las vacunas que ya tiene en su cartilla. Las pendientes las podrás registrar con fecha y veterinaria después.
              </Text>

              <View style={styles.vaccinesBox}>
                {currentVaccines.map((item) => {
                  const isChecked = appliedVaccineIds.includes(item.id);
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.checkRow}
                      onPress={() => toggleVaccine(item.id)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={isChecked ? 'checkbox' : 'square-outline'}
                        size={22}
                        color={isChecked ? COLORS.primary : COLORS.neutralMedium}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.checkText}>{item.name}</Text>
                        <Text style={styles.checkSub}>Refuerzo cada {item.intervalMonths} meses</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity style={styles.saveFullButton} onPress={handleSave} activeOpacity={0.85}>
                <Text style={styles.saveFullText}>Guardar Mascota</Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        ) : (
          <View style={{ flex: 1 }}>
            {/* Encabezado del catálogo visual de razas */}
            <View style={styles.topHeader}>
              <TouchableOpacity onPress={() => setStep('form')} style={styles.backBtn} activeOpacity={0.7}>
                <Ionicons name="chevron-back" size={24} color={COLORS.neutralDark} />
              </TouchableOpacity>
              <Text style={styles.modalHeaderTitle}>Catálogo de Razas</Text>
              <View style={{ width: 40 }} />
            </View>

            <View style={{ flex: 1, paddingHorizontal: SPACING.lg }}>
              <View style={styles.tabsRow}>
                <TouchableOpacity
                  style={[styles.tabButton, species === 'dog' && styles.tabButtonActive]}
                  onPress={() => handleSelectSpecies('dog')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.tabText, species === 'dog' && styles.tabTextActive]}>Perros</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.tabButton, species === 'cat' && styles.tabButtonActive]}
                  onPress={() => handleSelectSpecies('cat')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.tabText, species === 'cat' && styles.tabTextActive]}>Gatos</Text>
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
                {/* Opción Mestizo / Cruza con icono vectorial limpio (sin asignar foto de otra raza) */}
                <TouchableOpacity
                  style={[
                    styles.mixedBreedBanner,
                    selectedBreed?.isMixed && styles.mixedBreedBannerActive,
                  ]}
                  onPress={() => {
                    setSelectedBreed(createMixedBreedItem(species));
                    setStep('form');
                  }}
                  activeOpacity={0.85}
                >
                  <View style={styles.mixedIconCircle}>
                    <Ionicons name="paw" size={24} color={COLORS.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.mixedTitle}>Mestizo / Cruza (Sin raza)</Text>
                    <Text style={styles.mixedSub}>
                      Usa un icono de huella limpio y después sube la foto real de tu compañero
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
                </TouchableOpacity>

                {/* Cuadrícula de 2 columnas con tus ilustraciones locales */}
                <View style={styles.catalogGrid}>
                  {(species === 'dog' ? DOG_BREEDS : CAT_BREEDS).map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.largeBreedCard,
                        selectedBreed?.id === item.id && styles.largeBreedCardActive,
                      ]}
                      onPress={() => {
                        setSelectedBreed(item);
                        setStep('form');
                      }}
                      activeOpacity={0.85}
                    >
                      {item.image && (
                        <Image
                          source={item.image}
                          style={styles.fullCardImage}
                          resizeMode="cover"
                          fadeDuration={0}
                        />
                      )}
                      <View style={styles.overlayNameBadge}>
                        <Text style={styles.overlayNameText} numberOfLines={1}>
                          {item.name}
                        </Text>
                      </View>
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

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    height: 52,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.neutralLight,
    marginBottom: SPACING.sm,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalHeaderTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.neutralDark,
  },
  inputLabel: {
    ...TYPOGRAPHY.caption,
    fontWeight: '700',
    color: COLORS.neutralDark,
    marginTop: SPACING.md,
    marginBottom: 6,
  },
  vaccineHelper: {
    fontSize: 12,
    color: COLORS.neutralMedium,
    marginBottom: 8,
    lineHeight: 17,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.neutralLight,
    borderRadius: 12,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.background,
    ...TYPOGRAPHY.body,
    color: COLORS.neutralDark,
  },
  // Contenedor del campo numérico de edad con etiqueta automática a la derecha
  ageInputContainer: {
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.neutralLight,
    borderRadius: 12,
    paddingLeft: SPACING.md,
    paddingRight: 8,
    backgroundColor: COLORS.background,
    flexDirection: 'row',
    alignItems: 'center',
  },
  ageInput: {
    flex: 1,
    height: '100%',
    ...TYPOGRAPHY.body,
    color: COLORS.neutralDark,
  },
  ageUnitBadge: {
    backgroundColor: COLORS.secondaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  ageUnitText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  selectBreedButton: {
    minHeight: 56,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 12,
    backgroundColor: COLORS.secondaryLight,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
  },
  selectedBreedRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectBreedText: {
    ...TYPOGRAPHY.h3,
    color: COLORS.primary,
  },
  selectBreedSub: {
    fontSize: 11,
    color: COLORS.neutralMedium,
    marginTop: 1,
  },
  smallPreviewImage: {
    width: 38,
    height: 38,
    borderRadius: 10,
    marginRight: 10,
  },
  smallVectorAvatar: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  vaccinesBox: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderWidth: 1,
    borderColor: COLORS.neutralLight,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.neutralLight,
  },
  checkText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.neutralDark,
  },
  checkSub: {
    fontSize: 11,
    color: COLORS.neutralMedium,
    marginTop: 1,
  },
  saveFullButton: {
    height: 52,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.xl,
    marginBottom: SPACING.xxl,
  },
  saveFullText: {
    ...TYPOGRAPHY.h3,
    color: COLORS.white,
  },
  tabsRow: {
    flexDirection: 'row',
    marginBottom: SPACING.md,
    gap: 8,
  },
  tabButton: {
    flex: 1,
    height: 42,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.neutralLight,
  },
  tabButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  tabText: {
    ...TYPOGRAPHY.h3,
    color: COLORS.neutralDark,
  },
  tabTextActive: {
    color: COLORS.white,
  },
  mixedBreedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.secondaryLight,
    borderRadius: 16,
    padding: 12,
    marginBottom: SPACING.md,
    borderWidth: 1.5,
    borderColor: COLORS.neutralLight,
    gap: 12,
  },
  mixedBreedBannerActive: {
    borderColor: COLORS.primary,
  },
  mixedIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mixedTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.neutralDark,
  },
  mixedSub: {
    fontSize: 12,
    color: COLORS.neutralMedium,
    marginTop: 2,
    lineHeight: 16,
  },
  catalogGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  largeBreedCard: {
    width: CARD_WIDTH,
    height: 185,
    borderRadius: 18,
    marginBottom: SPACING.md,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.neutralLight,
  },
  largeBreedCardActive: {
    borderWidth: 3,
    borderColor: COLORS.primary,
  },
  fullCardImage: {
    width: '100%',
    height: '100%',
  },
  overlayNameBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  overlayNameText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neutralDark,
    fontWeight: '700',
    fontSize: 12,
  },
});