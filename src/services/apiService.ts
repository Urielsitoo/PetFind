// src/services/apiService.ts
import { Publication } from '../models/Publication';

let misPublicaciones: Publication[] = [
  { id: 101, ubicacion: 'Parque Central', detalle: 'Se busca perrito chihuahua color miel.' },
  { id: 102, ubicacion: 'Colonia Obrera', detalle: 'Gatito gris perdido cerca del mercado.' },
  { id: 103, ubicacion: 'Av. Juárez', detalle: 'Perrito labrador encontrado con collar azul.' },
];

export const getPublications = async (): Promise<Publication[]> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      // Aquí altero un poco la info antes de mandarla como pidió el profe Orlando
      const datosModificados = misPublicaciones.map(item => ({
        ...item,
        detalle: item.detalle + ' - [Ok]'
      }));
      resolve(datosModificados);
    }, 300);
  });
};

export const createPublication = async (ubicacion: string, detalle: string): Promise<Publication> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const nuevoId = Date.now();
      const nueva: Publication = {
        id: nuevoId,
        ubicacion: 'Lugar: ' + ubicacion,
        detalle: detalle + ' (Nuevo post)',
      };
      misPublicaciones = [nueva, ...misPublicaciones];
      resolve(nueva);
    }, 300);
  });
};

export const updatePublication = async (id: number, ubicacion: string, detalle: string): Promise<Publication> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      misPublicaciones = misPublicaciones.map(item => 
        item.id === id ? { ...item, ubicacion, detalle } : item
      );
      resolve({ id, ubicacion, detalle });
    }, 300);
  });
};

export const patchPublication = async (id: number, nuevoDetalle: string): Promise<Publication> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      let itemActual = misPublicaciones.find(i => i.id === id) || misPublicaciones[0];
      itemActual = {
        ...itemActual,
        detalle: nuevoDetalle + ' (Patch aplicado)'
      };
      misPublicaciones = misPublicaciones.map(item => item.id === itemActual.id ? itemActual : item);
      resolve(itemActual);
    }, 300);
  });
};

export const deletePublication = async (id: number): Promise<boolean> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      misPublicaciones = misPublicaciones.filter(item => item.id !== id);
      resolve(true);
    }, 300);
  });
};