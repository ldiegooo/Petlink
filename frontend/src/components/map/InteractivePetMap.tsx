import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Navigation, Loader2 } from 'lucide-react';
import { PetReport } from '../../types/report';
import {
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  PRIVACY_RADIUS_METERS,
  applyPrivacyOffset,
  getUserLocation,
  Coordinates,
} from '../../utils/geoUtils';

interface InteractivePetMapProps {
  reports: PetReport[];
  selectedCategory?: 'Todos' | 'Perros' | 'Gatos' | 'Otros';
  onSelectReport?: (report: PetReport) => void;
  className?: string;
}

// Componente para controlar dinámicamente el centro del mapa
const MapFlyController = ({ center, zoom }: { center: [number, number]; zoom?: number }) => {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, zoom ?? map.getZoom(), { duration: 1.2 });
  }, [center, zoom, map]);
  return null;
};

// Generador de iconos personalizados con SVG / Tailwind para evitar errores de assets de Leaflet
const createCustomPinIcon = (kind: 'lost' | 'found' | 'sighting') => {
  const isLost = kind === 'lost';
  const isSighting = kind === 'sighting';

  const bgColor = isLost ? '#F59E0B' : isSighting ? '#3B82F6' : '#10B981';
  const iconSvg = isLost
    ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`
    : isSighting
    ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`
    : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

  return L.divIcon({
    html: `
      <div style="background-color: ${bgColor};" class="w-8 h-8 rounded-full flex items-center justify-center text-white shadow-md border-2 border-white transform transition-transform hover:scale-125 cursor-pointer">
        ${iconSvg}
      </div>
    `,
    className: 'custom-pet-marker',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
};

// Icono para la ubicación del usuario (Geolocation API)
const createUserMarkerIcon = () => {
  return L.divIcon({
    html: `
      <div class="relative flex items-center justify-center w-6 h-6">
        <div class="absolute w-6 h-6 bg-blue-500 rounded-full opacity-40 animate-ping"></div>
        <div class="relative w-4 h-4 bg-blue-600 rounded-full border-2 border-white shadow-md"></div>
      </div>
    `,
    className: 'custom-user-marker',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
};

export const InteractivePetMap = ({
  reports,
  selectedCategory = 'Todos',
  onSelectReport,
  className = 'h-64 sm:h-80 w-full',
}: InteractivePetMapProps) => {
  const [mapCenter, setMapCenter] = useState<[number, number]>(DEFAULT_MAP_CENTER);
  const [mapZoom, setMapZoom] = useState<number>(DEFAULT_MAP_ZOOM);
  const [userCoords, setUserCoords] = useState<Coordinates | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  // Filtrado de reportes según especie seleccionada
  const filteredReports = reports.filter((report) => {
    if (selectedCategory === 'Todos') return true;
    if (selectedCategory === 'Perros') return report.species === 'Perro';
    if (selectedCategory === 'Gatos') return report.species === 'Gato';
    return report.species === 'Otro';
  });

  // Handler para la Geolocation API del navegador (alternativa libre de Google Maps)
  const handleLocateUser = async () => {
    setIsLocating(true);
    setGeoNotice(null);
    try {
      const coords = await getUserLocation();
      setUserCoords(coords);
      setMapCenter([coords.lat, coords.lng]);
      setMapZoom(14);
      setGeoNotice('Ubicación detectada correctamente.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo obtener tu ubicación actual.';
      setGeoNotice(msg);
    } finally {
      setIsLocating(false);
      setTimeout(() => setGeoNotice(null), 5000);
    }
  };

  return (
    <div className={`relative isolate select-none ${className}`}>
      {/* Botón flotante para Geolocation API */}
      <div className="absolute top-3 right-3 z-[1000] flex flex-col items-end gap-1.5">
        <button
          type="button"
          onClick={handleLocateUser}
          disabled={isLocating}
          title="Centrar en mi ubicación actual"
          className="bg-white/95 hover:bg-white text-gray-800 p-2 sm:px-3 sm:py-1.5 rounded-full shadow-md border border-gray-200 text-xs font-semibold flex items-center gap-1.5 transition-all hover:shadow-lg disabled:opacity-60"
        >
          {isLocating ? (
            <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
          ) : (
            <Navigation className="w-3.5 h-3.5 text-petlink-green-600" />
          )}
          <span className="hidden sm:inline">Mi ubicación</span>
        </button>

        {geoNotice && (
          <div className="bg-gray-900/90 text-white text-[11px] px-2.5 py-1 rounded-lg shadow-lg max-w-[220px] text-right animate-in fade-in">
            {geoNotice}
          </div>
        )}
      </div>

      {/* Contenedor del Mapa Leaflet */}
      <MapContainer
        center={DEFAULT_MAP_CENTER}
        zoom={DEFAULT_MAP_ZOOM}
        scrollWheelZoom={false}
        className="w-full h-full z-0"
        style={{ minHeight: '100%', width: '100%' }}
      >
        <MapFlyController center={mapCenter} zoom={mapZoom} />

        {/* Capa de teselas de OpenStreetMap (Libre y gratuita) */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        {/* Marcador de la posición del usuario */}
        {userCoords && (
          <>
            <Marker position={[userCoords.lat, userCoords.lng]} icon={createUserMarkerIcon()}>
              <Popup>
                <div className="text-xs p-1 text-center font-medium">
                  <p className="font-bold text-gray-900">Tu ubicación actual</p>
                  <p className="text-gray-500 text-[10px]">Detectada vía Geolocation API</p>
                </div>
              </Popup>
            </Marker>
            <Circle
              center={[userCoords.lat, userCoords.lng]}
              radius={400}
              pathOptions={{
                color: '#3B82F6',
                fillColor: '#3B82F6',
                fillOpacity: 0.1,
                weight: 1,
              }}
            />
          </>
        )}

        {/* Marcadores de reportes comunitarios y círculos de privacidad */}
        {filteredReports.map((report, idx) => {
          // Si el reporte trae coordenadas las usamos, de lo contrario generamos una posición aproximada en Morelia
          const baseLat = report.coordinates?.lat ?? (DEFAULT_MAP_CENTER[0] + ((idx % 3) - 1) * 0.012);
          const baseLng = report.coordinates?.lng ?? (DEFAULT_MAP_CENTER[1] + (((idx + 1) % 3) - 1) * 0.012);

          // Ofuscación y privacidad (RNF-11, RB-11, ACT-F14-02): se muestra zona aproximada
          const displayCoords = applyPrivacyOffset(baseLat, baseLng, report.id);

          const isLost = report.kind === 'lost';
          const circleColor = isLost ? '#F59E0B' : '#10B981';

          return (
            <div key={report.id}>
              {/* Círculo de privacidad aproximada (RNF-11, RB-11) */}
              <Circle
                center={[displayCoords.lat, displayCoords.lng]}
                radius={PRIVACY_RADIUS_METERS}
                pathOptions={{
                  color: circleColor,
                  fillColor: circleColor,
                  fillOpacity: 0.12,
                  weight: 1.5,
                  dashArray: '3, 4',
                }}
              />

              {/* Marcador del reporte */}
              <Marker
                position={[displayCoords.lat, displayCoords.lng]}
                icon={createCustomPinIcon(report.kind)}
              >
                <Popup className="petlink-map-popup">
                  <div className="text-xs max-w-[200px] p-0.5">
                    <div className="relative h-24 w-full rounded-lg overflow-hidden mb-2 bg-gray-100">
                      <img
                        src={report.imageUrl}
                        alt={report.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      <span
                        className={`absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-sm ${
                          report.kind === 'sighting'
                            ? 'bg-blue-600'
                            : isLost
                            ? 'bg-amber-600'
                            : 'bg-petlink-green-600'
                        }`}
                      >
                        {report.badge}
                      </span>
                    </div>

                    <h4 className="font-bold text-gray-900 text-sm">{report.name}</h4>
                    <p className="text-gray-500 text-[11px] line-clamp-1">{report.location}</p>
                    <p className="text-gray-400 text-[10px] mt-0.5">{report.timeAgo}</p>

                    <div className="mt-1.5 pt-1.5 border-t border-gray-100 flex items-center justify-between gap-1">
                      <span className="text-[10px] text-gray-500 font-medium">
                        Zona aproximada (RNF-11)
                      </span>
                      {onSelectReport && (
                        <button
                          type="button"
                          onClick={() => onSelectReport(report)}
                          className="text-[11px] font-semibold text-petlink-green-700 hover:text-petlink-green-800 underline"
                        >
                          Ver ficha
                        </button>
                      )}
                    </div>
                  </div>
                </Popup>
              </Marker>
            </div>
          );
        })}
      </MapContainer>
    </div>
  );
};
