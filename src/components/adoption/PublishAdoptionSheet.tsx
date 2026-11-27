// src/components/adoption/PublishAdoptionSheet.tsx
import React, { useState } from 'react'; // useState guarda los datos temporales del formulario
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native'; // componentes nativos de formulario
import { BottomSheet } from '../shared/BottomSheet'; // ventana deslizable que cierra tocando fuera o deslizando
import { PhotoPickerField } from '../shared/PhotoPickerField'; // selector compartido de galería y cámara
import { PetCategory } from './AdoptionPetCard'; // reutiliza el tipo oficial de categorías

export interface NewAdoptionPayload {
  name: string;
  age: string;
  gender: 'Macho' | 'Hembra';
  category: PetCategory;
  description: string;
  phone: string;
  image?: string;
}

interface PublishAdoptionSheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: NewAdoptionPayload) => void;
}

export const PublishAdoptionSheet = ({ visible, onClose, onSubmit }: PublishAdoptionSheetProps) => {
  const [imageUri, setImageUri] = useState<string | null>(null); // fotografía de la mascota
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<'Macho' | 'Hembra'>('Macho');
  const [category, setCategory] = useState<PetCategory>('Cachorros');
  const [description, setDescription] = useState('');
  const [phone, setPhone] = useState('');

  // Valida los campos obligatorios, envía la mascota a AdoptionScreen y limpia el formulario
  const handlePublish = () => {
    if (!name.trim() || !age.trim() || !phone.trim()) {
      Alert.alert('Datos incompletos', 'Ingresa el nombre, la edad y un número de WhatsApp.');
      return;
    }

    onSubmit({
      name: name.trim(),
      age: age.trim(),
      gender,
      category,
      description: description.trim() || 'Busca un hogar responsable y lleno de cariño.',
      phone: phone.replace(/[^0-9]/g, ''), // deja únicamente dígitos para generar el enlace de WhatsApp
      image: imageUri || undefined,
    });

    // Reinicia todos los campos para la siguiente publicación
    setImageUri(null);
    setName('');
    setAge('');
    setGender('Macho');
    setCategory('Cachorros');
    setDescription('');
    setPhone('');
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Dar mascota en adopción">
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Selector reutilizable de cámara y galería con permisos nativos */}
        <PhotoPickerField
          imageUri={imageUri}
          onImageSelected={setImageUri}
          onRemove={() => setImageUri(null)}
          label="Fotografía de la mascota"
        />

        <Text style={styles.inputLabel}>Nombre</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej. Luna"
          placeholderTextColor="#A09382"
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.inputLabel}>Edad</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej. 6 meses o 2 años"
          placeholderTextColor="#A09382"
          value={age}
          onChangeText={setAge}
        />

        {/* Selector de sexo: Macho o Hembra */}
        <Text style={styles.inputLabel}>Sexo</Text>
        <View style={styles.optionsRow}>
          {(['Macho', 'Hembra'] as const).map((item) => (
            <TouchableOpacity
              key={item}
              style={[styles.optionBtn, gender === item && styles.optionBtnActive]}
              onPress={() => setGender(item)}
              activeOpacity={0.8}
            >
              <Text style={[styles.optionText, gender === item && styles.optionTextActive]}>
                {item}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Selector de categoría: Cachorros, Adultos o Urgentes */}
        <Text style={styles.inputLabel}>Categoría</Text>
        <View style={styles.optionsRow}>
          {(['Cachorros', 'Adultos', 'Urgentes'] as const).map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.optionBtn, category === cat && styles.optionBtnActive]}
              onPress={() => setCategory(cat)}
              activeOpacity={0.8}
            >
              <Text style={[styles.optionText, category === cat && styles.optionTextActive]}>
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.inputLabel}>Descripción</Text>
        <TextInput
          style={styles.multilineInput}
          placeholder="Ej. Vacunada, cariñosa y convive con niños"
          placeholderTextColor="#A09382"
          multiline
          value={description}
          onChangeText={setDescription}
        />

        <Text style={styles.inputLabel}>Teléfono / WhatsApp de contacto</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej. 8911234567"
          placeholderTextColor="#A09382"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />

        <TouchableOpacity style={styles.submitButton} onPress={handlePublish} activeOpacity={0.85}>
          <Text style={styles.submitButtonText}>Publicar en adopción</Text>
        </TouchableOpacity>
      </ScrollView>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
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
  multilineInput: {
    height: 78,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: '#FAF8F3',
    fontSize: 14,
    color: '#3D3425',
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  optionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  optionBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E8DFCE',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAF8F3',
  },
  optionBtnActive: {
    backgroundColor: '#3D3425',
    borderColor: '#3D3425',
  },
  optionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6E6252',
  },
  optionTextActive: {
    color: '#FFF8DF',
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
});