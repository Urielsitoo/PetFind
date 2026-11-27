// src/components/map/ReportLostPetSheet.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native';
import MapView, { Marker, Circle, PROVIDER_DEFAULT } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '../shared/BottomSheet';
import { PhotoPickerField } from '../shared/PhotoPickerField';
import { LostPetReport } from './LostPetCard';

// Catálogos de razas que cambian automáticamente según si el usuario elige Perro o Gato.
const DOG_BREEDS = [
  'Mestizo',
  'Chihuahua',
  'Labrador',
  'Pitbull',
  'Pastor Alemán',
  'Pug',
  'Husky',
  'Schnauzer',
  'Poodle',
  'Otra',
];

const CAT_BREEDS = [
  'Mestizo',
  'Atigrado',
  'Siamés',
  'Naranja',
  'Calicó',
  'Persa',
  'Angora',
  'Negro',
  'Otra',
];

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface NewLostPetPayload {
  petName: string;
  species: 'Perros' | 'Gatos';
  breed: string;
  zone: string;
  details: string;
  phone: string;
  latitude: number;
  longitude: number;
  imageUrl?: string;
}

interface ReportLostPetSheetProps {
  visible: boolean;
  userCoords: Coordinates;
  editingReport?: LostPetReport | null;
  onClose: () => void;
  onSubmit: (data: NewLostPetPayload) => void;
}

export const ReportLostPetSheet = ({
  visible,
  userCoords,
  editingReport = null,
  onClose,
  onSubmit,
}: ReportLostPetSheetProps) => {
  // Este estado alterna entre el formulario y el mapa dentro de la misma ventana para no encimar modales.
  const [step, setStep] = useState<'form' | 'mapPicker'>('form');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [petName, setPetName] = useState('');
  const [species, setSpecies] = useState<'Perros' | 'Gatos'>('Perros');
  const [breed, setBreed] = useState('Mestizo');
  const [zone, setZone] = useState('');
  const [details, setDetails] = useState('');
  const [phone, setPhone] = useState('');

  const [pickedCoords, setPickedCoords] = useState<Coordinates | null>(null);
  const [draftCoords, setDraftCoords] = useState<Coordinates>(userCoords);

  // Cuando se abre el modal, si viene un reporte para editar precarga sus datos; si es nuevo, limpia todo.
  useEffect(() => {
    if (!visible) return;
    setStep('form');

    if (editingReport) {
      setImageUri(editingReport.imageUrl || null);
      setPetName(editingReport.petName);
      setSpecies(editingReport.species);
      setBreed(editingReport.breed);
      setZone(editingReport.zone);
      setDetails(editingReport.details === 'Sin señas particulares' ? '' : editingReport.details);
      setPhone(editingReport.phone);
      const existingCoords = { latitude: editingReport.latitude, longitude: editingReport.longitude };
      setPickedCoords(existingCoords);
      setDraftCoords(existingCoords);
    } else {
      setImageUri(null);
      setPetName('');
      setSpecies('Perros');
      setBreed('Mestizo');
      setZone('');
      setDetails('');
      setPhone('');
      setPickedCoords(null);
      setDraftCoords(userCoords);
    }
  }, [visible, editingReport]);

  const handleSelectSpecies = (nextSpecies: 'Perros' | 'Gatos') => {
    setSpecies(nextSpecies);
    setBreed('Mestizo');
  };

  const handleOpenMapPicker = () => {
    setDraftCoords(pickedCoords || userCoords);
    setStep('mapPicker');
  };

  const handleConfirmLocation = () => {
    setPickedCoords(draftCoords);
    setStep('form');
  };

  // Valida que no falten nombre, zona ni teléfono, limpia el número para WhatsApp y envía los datos a MapScreen.
  const handlePublish = () => {
    if (!petName.trim() || !zone.trim() || !phone.trim()) {
      Alert.alert(
        'Datos incompletos',
        'Ingresa al menos el nombre de la mascota, la zona donde se vio y tu teléfono.'
      );
      return;
    }

    const finalCoords = pickedCoords || userCoords;

    onSubmit({
      petName: petName.trim(),
      species,
      breed,
      zone: zone.trim(),
      details: details.trim() || 'Sin señas particulares',
      phone: phone.replace(/[^0-9]/g, ''),
      latitude: finalCoords.latitude,
      longitude: finalCoords.longitude,
      imageUrl: imageUri || undefined,
    });

    onClose();
  };

  const availableBreeds = species === 'Perros' ? DOG_BREEDS : CAT_BREEDS;
  const isEditing = Boolean(editingReport);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={
        step === 'mapPicker'
          ? 'Marcar punto en el mapa'
          : isEditing
            ? 'Editar reporte'
            : 'Reportar mascota perdida'
      }
    >
      {step === 'form' ? (
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Componente reutilizable para tomar foto o elegir de la galería. */}
          <PhotoPickerField
            imageUri={imageUri}
            onImageSelected={setImageUri}
            onRemove={() => setImageUri(null)}
            label="Fotografía de la mascota (opcional)"
          />

          <Text style={styles.inputLabel}>Nombre de la mascota</Text>
          <TextInput
            style={styles.input}
            placeholder="Ej. Toby"
            placeholderTextColor="#A09382"
            value={petName}
            onChangeText={setPetName}
          />

          <Text style={styles.inputLabel}>Especie</Text>
          <View style={styles.speciesRow}>
            {(['Perros', 'Gatos'] as const).map((type) => (
              <TouchableOpacity
                key={type}
                style={[styles.speciesOption, species === type && styles.speciesOptionActive]}
                onPress={() => handleSelectSpecies(type)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.speciesOptionText,
                    species === type && styles.speciesOptionTextActive,
                  ]}
                >
                  {type === 'Perros' ? 'Perro' : 'Gato'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.inputLabel}>Raza</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.breedsRow}
          >
            {availableBreeds.map((item) => {
              const active = breed === item;
              return (
                <TouchableOpacity
                  key={item}
                  style={[styles.breedChip, active && styles.breedChipActive]}
                  onPress={() => setBreed(item)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.breedChipText, active && styles.breedChipTextActive]}>
                    {item}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={styles.inputLabel}>Zona donde se vio por última vez</Text>
          <TextInput
            style={styles.input}
            placeholder="Ej. Parque principal, Col. Centro"
            placeholderTextColor="#A09382"
            value={zone}
            onChangeText={setZone}
          />

          {/* Este botón cambia al paso del mapa para marcar la calle exacta donde se perdió la mascota. */}
          <TouchableOpacity
            style={[styles.mapPickerTrigger, Boolean(pickedCoords) && styles.mapPickerTriggerDone]}
            onPress={handleOpenMapPicker}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.mapPickerIconCircle,
                Boolean(pickedCoords) && styles.mapPickerIconCircleDone,
              ]}
            >
              <Ionicons
                name={pickedCoords ? 'checkmark' : 'location-outline'}
                size={20}
                color={pickedCoords ? '#FFFFFF' : '#3D3425'}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.mapPickerTitle}>
                {pickedCoords
                  ? 'Punto exacto marcado en el mapa'
                  : 'Marcar punto donde se vio por última vez'}
              </Text>
              <Text style={styles.mapPickerSub}>
                {pickedCoords
                  ? `Lat ${pickedCoords.latitude.toFixed(4)}, Lon ${pickedCoords.longitude.toFixed(4)} • Toca para ajustar`
                  : 'Abre el mapa y toca el lugar exacto para ayudar a encontrarlo'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#6E6252" />
          </TouchableOpacity>

          <Text style={styles.inputLabel}>Señas particulares (opcional)</Text>
          <TextInput
            style={styles.input}
            placeholder="Ej. Color negro, collar rojo"
            placeholderTextColor="#A09382"
            value={details}
            onChangeText={setDetails}
          />

          <Text style={styles.inputLabel}>Teléfono / WhatsApp de contacto</Text>
          <TextInput
            style={styles.input}
            placeholder="Ej. 8979717637"
            placeholderTextColor="#A09382"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />

          <TouchableOpacity style={styles.submitButton} onPress={handlePublish} activeOpacity={0.85}>
            <Text style={styles.submitButtonText}>
              {isEditing ? 'Guardar cambios' : 'Publicar reporte'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      ) : (
        /* Vista del mapa interactivo: el usuario toca cualquier punto o arrastra el pin rojo y confirma. */
        <View>
          <Text style={styles.pickerHelper}>
            Toca cualquier punto del mapa o arrastra el marcador rojo al lugar donde se vio por última vez.
          </Text>

          <View style={styles.pickerMapBox}>
            <MapView
              provider={PROVIDER_DEFAULT}
              style={StyleSheet.absoluteFill}
              initialRegion={{
                latitude: draftCoords.latitude,
                longitude: draftCoords.longitude,
                latitudeDelta: 0.007,
                longitudeDelta: 0.007,
              }}
              onPress={(e) => setDraftCoords(e.nativeEvent.coordinate)}
            >
              <Circle
                center={userCoords}
                radius={200}
                strokeWidth={1.5}
                strokeColor="rgba(37, 99, 235, 0.55)"
                fillColor="rgba(37, 99, 235, 0.1)"
              />

              <Marker
                coordinate={draftCoords}
                draggable
                onDragEnd={(e) => setDraftCoords(e.nativeEvent.coordinate)}
                title="Último lugar visto"
              >
                <View style={styles.pinMarkerOuter}>
                  <Ionicons name="paw" size={18} color="#FFFFFF" />
                </View>
              </Marker>
            </MapView>
          </View>

          <View style={styles.pickerActionsRow}>
            <TouchableOpacity
              style={styles.backToFormBtn}
              onPress={() => setStep('form')}
              activeOpacity={0.8}
            >
              <Text style={styles.backToFormText}>Volver</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.confirmPointBtn}
              onPress={handleConfirmLocation}
              activeOpacity={0.85}
            >
              <Ionicons name="checkmark" size={18} color="#FFF8DF" />
              <Text style={styles.submitButtonText}>Confirmar punto</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  // Estilos de las etiquetas y cajas de texto del formulario.
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3D3425',
    marginBottom: 6,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: '#FAF8F3',
    fontSize: 14,
    color: '#3D3425',
    marginBottom: 12,
  },
  // Fila de botones para elegir entre Perro y Gato.
  speciesRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  speciesOption: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAF8F3',
  },
  speciesOptionActive: {
    backgroundColor: '#3D3425',
    borderColor: '#3D3425',
  },
  speciesOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6E6252',
  },
  speciesOptionTextActive: {
    color: '#FFF8DF',
  },
  // Píldoras horizontales para elegir la raza.
  breedsRow: {
    gap: 8,
    paddingBottom: 12,
  },
  breedChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#FAF8F3',
    borderWidth: 1,
    borderColor: '#E8DFCE',
  },
  breedChipActive: {
    backgroundColor: '#3D3425',
    borderColor: '#3D3425',
  },
  breedChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6E6252',
  },
  breedChipTextActive: {
    color: '#FFF8DF',
  },
  // Botón para abrir el selector de mapa; cambia a verde cuando el usuario ya confirmó un punto.
  mapPickerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAF6EB',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#C2A649',
    borderRadius: 12,
    padding: 11,
    marginBottom: 14,
    gap: 10,
  },
  mapPickerTriggerDone: {
    borderStyle: 'solid',
    borderColor: '#2E7D32',
    backgroundColor: '#F1F8F2',
  },
  mapPickerIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFF8DF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapPickerIconCircleDone: {
    backgroundColor: '#2E7D32',
  },
  mapPickerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3D3425',
  },
  mapPickerSub: {
    fontSize: 11,
    color: '#6E6252',
    marginTop: 2,
  },
  submitButton: {
    backgroundColor: '#3D3425',
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 8,
  },
  submitButtonText: {
    color: '#FFF8DF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  // Contenedor del mapa selector y sus botones de Volver / Confirmar punto.
  pickerHelper: {
    fontSize: 13,
    color: '#6E6252',
    marginBottom: 12,
    lineHeight: 18,
  },
  pickerMapBox: {
    height: 350,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E8DFCE',
    marginBottom: 14,
  },
  pinMarkerOuter: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E53935',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pickerActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  backToFormBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F5EFE0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backToFormText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3D3425',
  },
  confirmPointBtn: {
    flex: 2,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#3D3425',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
});