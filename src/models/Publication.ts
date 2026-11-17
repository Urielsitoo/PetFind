// src/models/Publication.ts
export interface Publication {
  id: number;
  ubicacion: string;
  detalle: string;
}

// Función para transformar y validar los datos que vienen de la API externa
export const parsePublicationFromApi = (rawItem: any): Publication => {
  return {
    id: rawItem.id || Math.floor(Math.random() * 1000),
    ubicacion: rawItem.title ? rawItem.title.substring(0, 20) : 'Ubicación desconocida',
    detalle: rawItem.body || 'Sin detalles proporcionados por la API.',
  };
};