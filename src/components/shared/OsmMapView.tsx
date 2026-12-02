// src/components/shared/OsmMapView.tsx
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview'; // Permite cargar el mapa de OpenStreetMap (Leaflet) sin API Key

// Estructura de cada marcador (pin) que se dibuja en el mapa
export interface OsmMarker {
  id: string; // Identificador único del pin
  latitude: number; // Latitud del punto
  longitude: number; // Longitud del punto
  title?: string; // Título que aparece al tocar el pin
  description?: string; // Subtítulo o detalles al tocar el pin
  color?: string; // Color de fondo del círculo (ej. rojo perdido, verde encontrado)
  draggable?: boolean; // Si es true, el usuario puede arrastrar el pin con el dedo
}

// Estructura del círculo de perímetro (por ejemplo, el radio de 200 m en Mascotas Perdidas)
export interface OsmCircle {
  latitude: number; // Centro del círculo (latitud)
  longitude: number; // Centro del círculo (longitud)
  radius: number; // Radio en metros
}

// Propiedades que recibe el componente OsmMapView
interface OsmMapViewProps {
  center: { latitude: number; longitude: number }; // Coordenada inicial donde se centra el mapa
  zoom?: number; // Nivel de acercamiento (por defecto 15)
  markers?: OsmMarker[]; // Lista de pines a mostrar
  circle?: OsmCircle; // Círculo de perímetro opcional
  onMapPress?: (coords: { latitude: number; longitude: number }) => void; // Se dispara al tocar cualquier parte del mapa
  onMarkerDragEnd?: (coords: { latitude: number; longitude: number }) => void; // Se dispara al soltar un pin arrastrable
  style?: any; // Estilos adicionales del contenedor
}

export const OsmMapView = ({
  center,
  zoom = 15,
  markers = [],
  circle,
  onMapPress,
  onMarkerDragEnd,
  style,
}: OsmMapViewProps) => {
  // Genera el HTML con Leaflet y OpenStreetMap solo cuando cambian el centro, zoom, pines o círculo
  const html = useMemo(() => {
    const safeMarkers = JSON.stringify(markers);
    const safeCircle = JSON.stringify(circle || null);

    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <!-- Estilos y librería gratuita de Leaflet para renderizar OpenStreetMap -->
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    /* El mapa ocupa el 100% del contenedor sin márgenes */
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #E8DFCE; }
    /* Estilo circular centrado con box-sizing para que el borde blanco no desplace el pin */
    .custom-pin {
      box-sizing: border-box;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      border: 3px solid #FFFFFF;
      box-shadow: 0 2px 6px rgba(0,0,0,0.35);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    // Inicializa el mapa centrado en las coordenadas recibidas, sin controles ni texto de atribución de Leaflet
    const map = L.map('map', {
      zoomControl: false,
      attributionControl: false
    }).setView([${center.latitude}, ${center.longitude}], ${zoom});

    // Carga las imágenes de calles de OpenStreetMap (100% gratis, sin API Key)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19
    }).addTo(map);

    // Si se pasó un círculo (ej. 200 metros), lo dibuja en azul translúcido
    const circleData = ${safeCircle};
    if (circleData) {
      L.circle([circleData.latitude, circleData.longitude], {
        radius: circleData.radius,
        color: 'rgba(37, 99, 235, 0.75)',
        weight: 2,
        fillColor: 'rgba(37, 99, 235, 0.14)',
        fillOpacity: 0.4
      }).addTo(map);
    }

    // Recorre y dibuja cada marcador recibido en la lista
    const markersData = ${safeMarkers};
    markersData.forEach(function(m) {
      // Crea el ícono circular con ancla exacta en el centro (12, 12) para alinear con el círculo
      const icon = L.divIcon({
        className: '',
        html: '<div class="custom-pin" style="background:' + (m.color || '#E53935') + ';"></div>',
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      const marker = L.marker([m.latitude, m.longitude], {
        icon: icon,
        draggable: Boolean(m.draggable)
      }).addTo(map);

      // Si el pin tiene título o descripción, muestra un globo al tocarlo
      if (m.title || m.description) {
        marker.bindPopup('<b>' + (m.title || '') + '</b>' + (m.description ? '<br/>' + m.description : ''));
      }

      // Si el pin es arrastrable, envía las nuevas coordenadas a React Native al soltarlo
      if (m.draggable) {
        marker.on('dragend', function(e) {
          const pos = e.target.getLatLng();
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'dragend',
            latitude: pos.lat,
            longitude: pos.lng
          }));
        });
      }
    });

    // Detecta cuando el usuario toca cualquier punto del mapa y envía las coordenadas a React Native
    map.on('click', function(e) {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'press',
        latitude: e.latlng.lat,
        longitude: e.latlng.lng
      }));
    });
  </script>
</body>
</html>`;
  }, [center.latitude, center.longitude, zoom, JSON.stringify(markers), JSON.stringify(circle)]);

  return (
    <View style={[styles.container, style]}>
      <WebView
        originWhitelist={['*']}
        source={{ html }}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        // Recibe los eventos de toque o arrastre enviados desde el mapa HTML
        onMessage={(event) => {
          try {
            const data = JSON.parse(event.nativeEvent.data);
            if (data.type === 'press' && onMapPress) {
              onMapPress({ latitude: data.latitude, longitude: data.longitude });
            } else if (data.type === 'dragend' && onMarkerDragEnd) {
              onMarkerDragEnd({ latitude: data.latitude, longitude: data.longitude });
            }
          } catch {
            // Ignora mensajes que no sean JSON válido
          }
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#E8DFCE',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});