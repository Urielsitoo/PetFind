// src/components/profile/EditProfileSheet.tsx
import React, { useState, useEffect } from 'react';
import {
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native';
import { BottomSheet } from '../shared/BottomSheet';

export interface ProfileData {
  fullName: string;
  username: string;
  bio: string;
  location: string;
}

interface EditProfileSheetProps {
  visible: boolean;
  initialData: ProfileData;
  onClose: () => void;
  onSave: (updated: ProfileData) => void;
}

// Este componente separa el formulario de edición usando nuestro BottomSheet reutilizable.
export const EditProfileSheet = ({
  visible,
  initialData,
  onClose,
  onSave,
}: EditProfileSheetProps) => {
  // Estados temporales para que si el usuario cancela, no se modifique el perfil original.
  const [tempName, setTempName] = useState(initialData.fullName);
  const [tempUsername, setTempUsername] = useState(initialData.username);
  const [tempBio, setTempBio] = useState(initialData.bio);
  const [tempLocation, setTempLocation] = useState(initialData.location);

  // Cada vez que se abre la ventana, recarga los datos actuales del perfil en las cajas de texto.
  useEffect(() => {
    if (visible) {
      setTempName(initialData.fullName);
      setTempUsername(initialData.username);
      setTempBio(initialData.bio);
      setTempLocation(initialData.location);
    }
  }, [visible, initialData]);

  // Esta función valida que el nombre y el @usuario no estén vacíos y limpia los espacios del usuario.
  const handleSave = () => {
    if (!tempName.trim() || !tempUsername.trim()) {
      Alert.alert('Campos requeridos', 'El nombre y el usuario no pueden quedar vacíos.');
      return;
    }

    onSave({
      fullName: tempName.trim(),
      username: tempUsername.trim().replace(/\s+/g, '_').toLowerCase(),
      bio: tempBio.trim(),
      location: tempLocation.trim(),
    });
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Editar perfil">
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text style={styles.inputLabel}>Nombre</Text>
        <TextInput
          style={styles.modalInput}
          placeholder="Tu nombre"
          placeholderTextColor="#A09382"
          value={tempName}
          onChangeText={setTempName}
        />

        <Text style={styles.inputLabel}>Nombre de usuario</Text>
        <TextInput
          style={styles.modalInput}
          placeholder="ej. uriel_petfind"
          placeholderTextColor="#A09382"
          autoCapitalize="none"
          value={tempUsername}
          onChangeText={setTempUsername}
        />

        <Text style={styles.inputLabel}>Biografía</Text>
        <TextInput
          style={[styles.modalInput, styles.bioInput]}
          placeholder="Cuéntale a la comunidad sobre ti y tus mascotas"
          placeholderTextColor="#A09382"
          multiline
          maxLength={150}
          value={tempBio}
          onChangeText={setTempBio}
        />

        <Text style={styles.inputLabel}>Ciudad</Text>
        <TextInput
          style={styles.modalInput}
          placeholder="Ej. Camargo, Tamps."
          placeholderTextColor="#A09382"
          value={tempLocation}
          onChangeText={setTempLocation}
        />

        <TouchableOpacity style={styles.saveButton} onPress={handleSave} activeOpacity={0.85}>
          <Text style={styles.saveButtonText}>Guardar cambios</Text>
        </TouchableOpacity>
      </ScrollView>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  // Estilos de etiquetas y cajas de texto del formulario de edición.
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3D3425',
    marginBottom: 5,
  },
  modalInput: {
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
  // Hace la caja de biografía más alta y alinea el texto arriba en Android.
  bioInput: {
    height: 76,
    textAlignVertical: 'top',
    paddingTop: 10,
  },
  // Botón principal café oscuro para confirmar los cambios del perfil.
  saveButton: {
    backgroundColor: '#3D3425',
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 8,
  },
  saveButtonText: {
    color: '#FFF8DF',
    fontSize: 15,
    fontWeight: 'bold',
  },
});