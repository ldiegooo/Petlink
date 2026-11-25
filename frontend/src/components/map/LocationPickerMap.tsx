import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Navigation, Loader2, AlertCircle, CheckCircle2, Maximize2, X, MapPin } from 'lucide-react';
import { getUserLocation, PRIVACY_RADIUS_METERS, DEFAULT_MAP_CENTER } from '../../utils/geoUtils';

interface LocationPickerMapProps {
  position: [number, number]; // [lat, lng]
  onChange: (position: [number, number]) => void;
  hasMarker?: boolean;
  variant?: 'sighting' | 'lost' | 'found';
  allowFullscreen?: boolean;
  isConfirmed?: boolean;
  onConfirm?: () => void;
  className?: string;
}

// Fuerza a Leaflet a recalcular dimensiones al abrirse dentro de un modal/portal a pantalla completa
function MapSizeInvalidator({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    const timer = window.setTimeout(() => {
      map.invalidateSize();
      map.setView(center, Math.max(map.getZoom(), 15));
    }, 120);
    return () => window.clearTimeout(timer);
  }, [map, center]);
  return null;
}

function createPickerIcon(variant: 'sighting' | 'lost' | 'found') {
  const bgColor =
    variant === 'lost' ? '#F59E0B' : variant === 'found' ? '#10B981' : '#3B82F6';

  return L.divIcon({
    html: `
      <div style="background-color: ${bgColor};" class="w-8 h-8 rounded-full flex items-center justify-center text-white shadow-lg border-2 border-white cursor-grab active:cursor-grabbing transform transition-transform hover:scale-125">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
          <circle cx="12" cy="10" r="3"/>
        </svg>
      </div>
    `,
    className: 'petlink-picker-marker',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

// Componente para manejar clicks y arrastre sobre el mapa
function MapClickHandler({
  position,
  hasMarker,
  variant,
  onChange,
}: {
  position: [number, number];
  hasMarker: boolean;
  variant: 'sighting' | 'lost' | 'found';
  onChange: (pos: [number, number]) => void;
}) {
  const icon = useMemo(() => createPickerIcon(variant), [variant]);
  const circleColor =
    variant === 'lost' ? '#F59E0B' : variant === 'found' ? '#10B981' : '#3B82F6';

  const map = useMapEvents({
    click(e) {
      onChange([e.latlng.lat, e.latlng.lng]);
    },
  });

  // Si la posición cambia (ej: clic o botón Usar mi ubicación), centrar suavemente cuando hay marcador
  useEffect(() => {
    if (!hasMarker) return;
    map.flyTo(position, Math.max(map.getZoom(), 15), { duration: 0.7 });
  }, [position, hasMarker, map]);

  if (!hasMarker) return null;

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
        icon={icon}
      />
      {/* Círculo de ofuscación / zona aproximada (RNF-11, RB-11) */}
      <Circle
        center={position}
        radius={PRIVACY_RADIUS_METERS}
        pathOptions={{
          color: circleColor,
          fillColor: circleColor,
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
  hasMarker = true,
  variant = 'sighting',
  allowFullscreen = false,
  isConfirmed = false,
  onConfirm,
  className = 'h-52 w-full',
}: LocationPickerMapProps) => {
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [geoFeedback, setGeoFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isFullscreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  const handleUseMyLocation = async () => {
    setIsLocating(true);
    setGeoFeedback(null);
    try {
      const coords = await getUserLocation();
      onChange([coords.lat, coords.lng]);
      setGeoFeedback({
        type: 'success',
        text: 'Ubicación GPS obtenida como punto inicial. Puedes mover el marcador si el evento ocurrió en otro punto.',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo obtener tu ubicación actual.';
      setGeoFeedback({
        type: 'error',
        text: `${msg} Puedes seleccionar el punto directamente tocando el mapa.`,
      });
    } finally {
      setIsLocating(false);
    }
  };

  const safeCenter: [number, number] =
    position.length === 2 ? position : DEFAULT_MAP_CENTER;

  return (
    <div className="space-y-1.5">
      <div className={`relative isolate select-none rounded-2xl overflow-hidden border border-gray-200 ${className}`}>
        {/* Botones flotantes en el mapa compacto: Ampliar mapa y Usar mi ubicación */}
        <div className="absolute top-2.5 right-2.5 z-[1000] flex flex-wrap items-center justify-end gap-1.5">
          {allowFullscreen && (
            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              title="Abrir mapa a pantalla completa"
              className="bg-white/95 hover:bg-white text-gray-800 px-3 py-1.5 rounded-full shadow-md border border-gray-200 text-xs font-semibold flex items-center gap-1.5 transition-all hover:shadow-lg cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 text-petlink-green-600" />
              <span>Ampliar mapa</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={isLocating}
            title="Usar mi ubicación actual como punto inicial"
            className="bg-white/95 hover:bg-white text-gray-800 px-3 py-1.5 rounded-full shadow-md border border-gray-200 text-xs font-semibold flex items-center gap-1.5 transition-all hover:shadow-lg disabled:opacity-60 cursor-pointer"
          >
            {isLocating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-petlink-green-600" />
            ) : (
              <Navigation className="w-3.5 h-3.5 text-petlink-green-600" />
            )}
            <span>{isLocating ? 'Obteniendo GPS...' : 'Usar mi ubicación'}</span>
          </button>
        </div>

        {/* Contenedor Leaflet (scrollWheelZoom desactivado para no bloquear el scroll del formulario) */}
        <MapContainer
          center={safeCenter}
          zoom={14}
          scrollWheelZoom={false}
          className="w-full h-full z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
          />
          <MapClickHandler
            position={position}
            hasMarker={hasMarker}
            variant={variant}
            onChange={onChange}
          />
        </MapContainer>
      </div>

      {geoFeedback && (
        <div
          role={geoFeedback.type === 'error' ? 'alert' : 'status'}
          className={`p-2.5 rounded-xl border text-[11px] flex items-start gap-2 ${
            geoFeedback.type === 'error'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
          }`}
        >
          {geoFeedback.type === 'error' ? (
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
          )}
          <span>{geoFeedback.text}</span>
        </div>
      )}

      {/* Visor de mapa a pantalla completa mediante Portal */}
      {allowFullscreen &&
        isFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[2000] bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in"
            role="dialog"
            aria-modal="true"
            aria-label="Seleccionar ubicación en mapa a pantalla completa"
            onClick={(e) => {
              e.stopPropagation();
              setIsFullscreen(false);
            }}
          >
            <div
              className="bg-white rounded-3xl w-full max-w-6xl h-[92dvh] sm:h-[90dvh] flex flex-col overflow-hidden shadow-2xl border border-gray-200"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Encabezado del mapa ampliado */}
              <div className="px-4 py-3 sm:px-6 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2 shrink-0 bg-white">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-petlink-green-50 text-petlink-green-700 flex items-center justify-center border border-petlink-green-200 shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-gray-900">
                      Seleccionar ubicación del reporte
                    </h3>
                    <p className="text-[11px] text-gray-500">
                      Haz clic o toca en el mapa para colocar el marcador y arrástralo para ajustar el punto exacto.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUseMyLocation}
                    disabled={isLocating}
                    className="px-3 py-1.5 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-800 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {isLocating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-petlink-green-600" />
                    ) : (
                      <Navigation className="w-3.5 h-3.5 text-petlink-green-600" />
                    )}
                    <span>{isLocating ? 'Obteniendo GPS...' : 'Usar mi ubicación'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsFullscreen(false)}
                    aria-label="Cerrar mapa ampliado"
                    className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Lienzo del mapa a pantalla completa */}
              <div className="relative flex-1 min-h-0 w-full">
                <MapContainer
                  center={safeCenter}
                  zoom={15}
                  scrollWheelZoom={true}
                  className="w-full h-full z-0"
                >
                  <MapSizeInvalidator center={safeCenter} />
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    maxZoom={19}
                  />
                  <MapClickHandler
                    position={position}
                    hasMarker={hasMarker}
                    variant={variant}
                    onChange={onChange}
                  />
                </MapContainer>
              </div>

              {/* Barra inferior con estado y acciones Confirmar ubicación / Cerrar */}
              <div className="px-4 py-3 sm:px-6 border-t border-gray-100 bg-white shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="text-xs">
                  {geoFeedback ? (
                    <span
                      className={`font-medium flex items-center gap-1.5 ${
                        geoFeedback.type === 'error' ? 'text-amber-800' : 'text-emerald-800'
                      }`}
                    >
                      {geoFeedback.type === 'error' ? (
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      <span>{geoFeedback.text}</span>
                    </span>
                  ) : isConfirmed && hasMarker ? (
                    <span className="text-emerald-700 font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Ubicación confirmada. Si mueves el marcador, deberás confirmarla de nuevo.</span>
                    </span>
                  ) : hasMarker ? (
                    <span className="text-amber-700 font-medium flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Punto marcado en el mapa. Pulsa «Confirmar ubicación» para guardar este punto.</span>
                    </span>
                  ) : (
                    <span className="text-gray-500">
                      Aún no has seleccionado un punto. Toca el mapa o usa el botón «Usar mi ubicación».
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsFullscreen(false)}
                    className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    Cerrar
                  </button>

                  <button
                    type="button"
                    disabled={!hasMarker}
                    onClick={() => {
                      if (onConfirm) {
                        onConfirm();
                      }
                      setIsFullscreen(false);
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
                      hasMarker
                        ? 'bg-petlink-green-600 hover:bg-petlink-green-700 text-white shadow-xs cursor-pointer'
                        : 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Confirmar ubicación</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
