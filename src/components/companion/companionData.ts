// src/components/companion/companionData.ts

// Plantilla de cada raza del catálogo visual
export interface BreedItem {
  id: string;
  name: string;
  image: number | null; // null cuando es Mestizo / Cruza para mostrar icono vectorial limpio
  isMixed?: boolean;
}

// Plantilla de cada vacuna según especie
export interface VaccineInfo {
  id: string;
  name: string;
  intervalMonths: number; // cada cuántos meses requiere refuerzo (ej. Rabia cada 12 meses)
}

// Registro verificado de una vacuna aplicada con fecha y clínica
export interface AppliedVaccineRecord {
  id: string;
  name: string;
  appliedDate: string; // fecha ingresada de aplicación (ej. 22/11/2026)
  nextDueDate: string; // fecha calculada del próximo refuerzo
  vetClinic?: string; // veterinaria o médico que la aplicó
}

// Recordatorio de horario de comida (solo notificación, sin botón manipulable)
export interface FeedingScheduleItem {
  id: string;
  label: string;
  time: string;
  enabled: boolean;
}

// Expediente completo de cada mascota registrada (soporta múltiples mascotas por usuario)
export interface RegisteredPet {
  id: string; // identificador único para poder tener varios perros o gatos
  name: string;
  species: 'Perro' | 'Gato';
  breed: string;
  image: number | null; // ilustración temporal de raza o null si es Mestizo / Cruza
  isMixed?: boolean;
  customPhotoUri?: string; // fotografía real tomada con cámara o elegida de galería
  age: string;
  appliedVaccines: AppliedVaccineRecord[];
  pendingVaccines: VaccineInfo[];
  feedingSchedule: FeedingScheduleItem[];
}

// Catálogo local de perros mapeado a assets/dogs
export const DOG_BREEDS: BreedItem[] = [
  { id: 'd1', name: 'Chihuahua', image: require('../../../assets/dogs/chihuahua.jpeg') },
  { id: 'd2', name: 'Doberman', image: require('../../../assets/dogs/doberman.png') },
  { id: 'd3', name: 'French Bulldog', image: require('../../../assets/dogs/french_bulldog.png') },
  { id: 'd4', name: 'Golden Retriever', image: require('../../../assets/dogs/golde_retriever.png') },
  { id: 'd5', name: 'Husky', image: require('../../../assets/dogs/husky.png') },
  { id: 'd6', name: 'Labrador Retriever', image: require('../../../assets/dogs/labrador_retriever.png') },
  { id: 'd7', name: 'Pastor Alemán', image: require('../../../assets/dogs/pastor_aleman.jpeg') },
  { id: 'd8', name: 'Perro Salchicha', image: require('../../../assets/dogs/perro_salchicha.png') },
  { id: 'd9', name: 'Pomeranian', image: require('../../../assets/dogs/pomeranian.png') },
  { id: 'd10', name: 'Poodle', image: require('../../../assets/dogs/poodle.png') },
  { id: 'd11', name: 'Pug', image: require('../../../assets/dogs/pug.png') },
  { id: 'd12', name: 'Shih Tzu', image: require('../../../assets/dogs/shih_tzu.png') },
];

// Catálogo local de gatos mapeado a assets/cats
export const CAT_BREEDS: BreedItem[] = [
  { id: 'c1', name: 'Atigrado Naranja', image: require('../../../assets/cats/gato_atigrado_naranja.png') },
  { id: 'c2', name: 'Blanco con Negro', image: require('../../../assets/cats/gato_blanco_con_negro.png') },
  { id: 'c3', name: 'Gato Gris', image: require('../../../assets/cats/gato_gris.png') },
  { id: 'c4', name: 'Manchas Cafés', image: require('../../../assets/cats/gato_mancha_cafes.png') },
  { id: 'c5', name: 'Gato Negro', image: require('../../../assets/cats/gato_negro.png') },
  { id: 'c6', name: 'Gato Persa', image: require('../../../assets/cats/gato_persa.png') },
  { id: 'c7', name: 'Gato Siamés', image: require('../../../assets/cats/gato_siames.png') },
  { id: 'c8', name: 'Tres Colores', image: require('../../../assets/cats/gato_tres_colores.png') },
];

// Esquema de vacunación específico para perros
export const DOG_VACCINES: VaccineInfo[] = [
  { id: 'dv1', name: 'Quíntuple / Séxtuple (Parvo y Moquillo)', intervalMonths: 12 },
  { id: 'dv2', name: 'Rabia (Refuerzo anual)', intervalMonths: 12 },
  { id: 'dv3', name: 'Bordetella (Tos de las perreras)', intervalMonths: 12 },
  { id: 'dv4', name: 'Desparasitación Interna', intervalMonths: 4 },
];

// Esquema de vacunación específico para gatos
export const CAT_VACCINES: VaccineInfo[] = [
  { id: 'cv1', name: 'Triple Felina', intervalMonths: 12 },
  { id: 'cv2', name: 'Leucemia Felina (FeLV)', intervalMonths: 12 },
  { id: 'cv3', name: 'Rabia (Refuerzo anual)', intervalMonths: 12 },
  { id: 'cv4', name: 'Desparasitación Interna', intervalMonths: 4 },
];

// Horarios de notificación predeterminados para comida
export const DEFAULT_FEEDING_SCHEDULE: FeedingScheduleItem[] = [
  { id: 'f1', label: 'Desayuno', time: '08:00 AM', enabled: true },
  { id: 'f2', label: 'Comida', time: '03:00 PM', enabled: true },
  { id: 'f3', label: 'Cena', time: '08:00 PM', enabled: true },
];

// Crea la opción Mestizo / Cruza con imagen en null para usar el icono vectorial limpio
export const createMixedBreedItem = (species: 'dog' | 'cat'): BreedItem => ({
  id: species === 'dog' ? 'mixed-dog' : 'mixed-cat',
  name: 'Mestizo / Cruza',
  image: null, // sin foto de otra raza; la interfaz pinta un icono vectorial hasta subir foto real
  isMixed: true,
});

// Formatea la fecha actual en DD/MM/AAAA
export const getTodayFormatted = (): string => {
  const today = new Date();
  return `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;
};

// Calcula la fecha de próximo refuerzo sumando los meses correspondientes a la fecha dada
export const buildAppliedVaccineRecord = (
  vaccine: VaccineInfo,
  customDate?: string,
  vetClinic?: string
): AppliedVaccineRecord => {
  const appliedDate = customDate?.trim() || getTodayFormatted();
  const parts = appliedDate.split('/');
  const baseDate =
    parts.length === 3
      ? new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]))
      : new Date();

  const validDate = isNaN(baseDate.getTime()) ? new Date() : baseDate;
  const nextDue = new Date(validDate);
  nextDue.setMonth(nextDue.getMonth() + vaccine.intervalMonths);

  const nextDueDate = `${String(nextDue.getDate()).padStart(2, '0')}/${String(
    nextDue.getMonth() + 1
  ).padStart(2, '0')}/${nextDue.getFullYear()}`;

  return {
    id: vaccine.id,
    name: vaccine.name,
    appliedDate,
    nextDueDate,
    vetClinic: vetClinic?.trim() || undefined,
  };
};