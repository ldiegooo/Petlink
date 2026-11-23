import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Navigation, Loader2 } from 'lucide-react';
import { getUserLocation, PRIVACY_RADIUS_METERS, DEFAULT_MAP_CENTER } from '../../utils/geoUtils';

interface LocationPickerMapProps {
  position: [number, number]; // [lat, lng]
  onChange: (position: [number, number]) => void;
  className?: string;
}

// Icono llamativo para el pin de selección de avistamiento
const sightingPickerIcon = L.divIcon({
  html: `
    <div style="background-color: #3B82F6;" class="w-8 h-8 rounded-full flex items-center justify-center text-white shadow-lg border-2 border-white cursor-grab active:cursor-grabbing transform transition-transform hover:scale-125">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
        <circle cx="12" cy="12" r="3"/>
      </svg>
    </div>
  `,
  className: 'sighting-picker-marker',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

// Componente para manejar clicks y arrastre sobre el mapa
function MapClickHandler({
  position,
  onChange,
}: {
  position: [number, number];
  onChange: (pos: [number, number]) => void;
}) {
  const map = useMapEvents({
    click(e) {
      onChange([e.latlng.lat, e.latlng.lng]);
    },
  });

  // Si la posición cambia externamente (ej: botón mi ubicación), centrar suavemente
  useEffect(() => {
    map.flyTo(position, map.getZoom(), { duration: 0.8 });
  }, [position, map]);

  return (
    <>
      <Marker
        position={position}
        draggable={true}
        eventHandlers={{
          dragend(e) {
            const marker = e.target;
            const latlng = marker.getLatLng();
            onChange([latlng.lat, latlng.lng]);
          },
        }}
        icon={sightingPickerIcon}
      />
      {/* Círculo de ofuscación / zona aproximada (RNF-11, RB-11) */}
      <Circle
        center={position}
        radius={PRIVACY_RADIUS_METERS}
        pathOptions={{
          color: '#3B82F6',
          fillColor: '#3B82F6',
          fillOpacity: 0.15,
          weight: 1.5,
          dashArray: '3, 4',
        }}
      />
    </>
  );
}

export const LocationPickerMap = ({
  position,
  onChange,
  className = 'h-52 w-full',
}: LocationPickerMapProps) => {
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  const handleUseMyLocation = async () => {
    setIsLocating(true);
    setGeoNotice(null);
    try {
      const coords = await getUserLocation();
      onChange([coords.lat, coords.lng]);
      setGeoNotice('Ubicación fijada en tu posición actual.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo obtener tu ubicación.';
      setGeoNotice(msg);
    } finally {
      setIsLocating(false);
      setTimeout(() => setGeoNotice(null), 4000);
    }
  };

  return (
    <div className={`relative isolate select-none rounded-2xl overflow-hidden border border-gray-200 ${className}`}>
      {/* Botón flotante para Geolocation API */}
      <div className="absolute top-2.5 right-2.5 z-[1000] flex flex-col items-end gap-1">
        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={isLocating}
          title="Fijar en mi posición actual con Geolocation API"
          className="bg-white/95 hover:bg-white text-gray-800 px-2.5 py-1.5 rounded-full shadow-md border border-gray-200 text-xs font-semibold flex items-center gap-1.5 transition-all hover:shadow-lg disabled:opacity-60"
        >
          {isLocating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-petlink-green-600" />
          ) : (
            <Navigation className="w-3.5 h-3.5 text-petlink-green-600" />
          )}
          <span>Mi ubicación</span>
        </button>

        {geoNotice && (
          <div className="bg-gray-900/90 text-white text-[10px] px-2 py-1 rounded shadow-md max-w-[200px] text-right">
            {geoNotice}
          </div>
        )}
      </div>

      {/* Contenedor Leaflet */}
      <MapContainer
        center={position.length === 2 ? position : DEFAULT_MAP_CENTER}
        zoom={14}
        scrollWheelZoom={false}
        className="w-full h-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <MapClickHandler position={position} onChange={onChange} />
      </MapContainer>
    </div>
  );
};
