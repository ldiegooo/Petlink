import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import {
  Navigation,
  Loader2,
  X,
  ZoomIn,
  Maximize2,
  Minimize2,
  AlertTriangle,
  Check,
  Eye,
  MapPin,
} from 'lucide-react';
import { PetReport } from '../../types/report';
import { ValidatedMapSighting } from '../../types/sighting';
import {
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  PRIVACY_RADIUS_METERS,
  applyPrivacyOffset,
  getUserLocation,
  Coordinates,
} from '../../utils/geoUtils';

export type MapSpeciesCategory = 'Todos' | 'Perros' | 'Gatos' | 'Otros';

const MAP_CATEGORIES: MapSpeciesCategory[] = ['Todos', 'Perros', 'Gatos', 'Otros'];

interface InteractivePetMapProps {
  reports: PetReport[];
  validatedSightings?: ValidatedMapSighting[];
  selectedCategory?: MapSpeciesCategory;
  onSelectCategory?: (category: MapSpeciesCategory) => void;
  onSelectReport?: (report: PetReport) => void;
  className?: string;
}

function normalizeSightingSpecies(rawSpecies?: string | null): 'Perro' | 'Gato' | 'Otro' {
  const lower = (rawSpecies ?? '').toLowerCase();
  if (lower.includes('perro') || lower.includes('canino')) return 'Perro';
  if (lower.includes('gato') || lower.includes('felino')) return 'Gato';
  return 'Otro';
}

// Sincroniza el centro y zoom actuales cuando el usuario mueve el mapa y recalcula tamaño al ampliar
const MapViewportController = ({
  flyTarget,
  invalidateTrigger,
  onViewportChange,
}: {
  flyTarget: { center: [number, number]; zoom: number; seq: number } | null;
  invalidateTrigger?: boolean;
  onViewportChange: (center: [number, number], zoom: number) => void;
}) => {
  const map = useMap();

  useMapEvents({
    moveend() {
      const c = map.getCenter();
      onViewportChange([c.lat, c.lng], map.getZoom());
    },
    zoomend() {
      const c = map.getCenter();
      onViewportChange([c.lat, c.lng], map.getZoom());
    },
  });

  useEffect(() => {
    if (!flyTarget) return;
    map.flyTo(flyTarget.center, flyTarget.zoom, { duration: 1.1 });
  }, [flyTarget, map]);

  useEffect(() => {
    map.invalidateSize();
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [invalidateTrigger, map]);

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
  validatedSightings = [],
  selectedCategory = 'Todos',
  onSelectCategory,
  onSelectReport,
  className = 'h-64 sm:h-80 w-full',
}: InteractivePetMapProps) => {
  const [mapCenter, setMapCenter] = useState<[number, number]>(DEFAULT_MAP_CENTER);
  const [mapZoom, setMapZoom] = useState<number>(DEFAULT_MAP_ZOOM);
  const [flyTarget, setFlyTarget] = useState<{
    center: [number, number];
    zoom: number;
    seq: number;
  } | null>(null);
  const [userCoords, setUserCoords] = useState<Coordinates | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [internalCategory, setInternalCategory] = useState<MapSpeciesCategory>(selectedCategory);
  const [failedSightingPhotos, setFailedSightingPhotos] = useState<Record<string, boolean>>({});
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    alt: string;
    title: string;
  } | null>(null);

  useEffect(() => {
    setInternalCategory(selectedCategory);
  }, [selectedCategory]);

  const activeCategory = onSelectCategory ? selectedCategory : internalCategory;

  const handleCategorySelect = (cat: MapSpeciesCategory) => {
    setInternalCategory(cat);
    if (onSelectCategory) {
      onSelectCategory(cat);
    }
  };

  useEffect(() => {
    if (!lightboxImage && !isFullscreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxImage) {
          setLightboxImage(null);
        } else if (isFullscreen) {
          setIsFullscreen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxImage, isFullscreen]);

  const reportsById = useMemo(() => {
    const map = new Map<string, PetReport>();
    for (const r of reports) {
      map.set(r.id, r);
    }
    return map;
  }, [reports]);

  // Filtrado de reportes según especie seleccionada y ventana de 24h para mascotas ya encontradas/reunidas
  const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
  const filteredReports = reports.filter((report) => {
    const isResolvedOrFound =
      report.estadoCaso === 'REUNIDA_CON_SU_FAMILIA' ||
      report.estadoPublicacion === 'CERRADO_POR_USUARIO' ||
      report.kind === 'found';
    if (isResolvedOrFound) {
      const refDate = report.actualizadoEn || report.creadoEn || report.fechaEvento;
      if (refDate) {
        const elapsed = Date.now() - new Date(refDate).getTime();
        if (!isNaN(elapsed) && elapsed > TWENTY_FOUR_HOURS_MS) {
          return false;
        }
      }
    }

    if (activeCategory === 'Todos') return true;
    if (activeCategory === 'Perros') return report.species === 'Perro';
    if (activeCategory === 'Gatos') return report.species === 'Gato';
    return report.species === 'Otro';
  });

  // Filtrado y deduplicación de avistamientos exclusivamente VALIDADOS según especie del reporte asociado
  const filteredValidatedSightings = useMemo(() => {
    const seen = new Set<string>();
    return validatedSightings.filter((sighting) => {
      if (sighting.estadoRevision !== 'VALIDADO') return false;
      if (!sighting.id || seen.has(sighting.id)) return false;
      seen.add(sighting.id);

      if (activeCategory === 'Todos') return true;
      const parentReport = reportsById.get(sighting.reporteId);
      const species =
        parentReport?.species ?? normalizeSightingSpecies(sighting.reporte?.especie);

      if (activeCategory === 'Perros') return species === 'Perro';
      if (activeCategory === 'Gatos') return species === 'Gato';
      return species === 'Otro';
    });
  }, [validatedSightings, activeCategory, reportsById]);

  // Handler para la Geolocation API del navegador (alternativa libre de Google Maps)
  const handleLocateUser = async () => {
    setIsLocating(true);
    setGeoNotice(null);
    try {
      const coords = await getUserLocation();
      setUserCoords(coords);
      const targetCenter: [number, number] = [coords.lat, coords.lng];
      setMapCenter(targetCenter);
      setMapZoom(14);
      setFlyTarget((prev) => ({
        center: targetCenter,
        zoom: 14,
        seq: (prev?.seq ?? 0) + 1,
      }));
      setGeoNotice('Ubicación detectada correctamente.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo obtener tu ubicación actual.';
      setGeoNotice(msg);
    } finally {
      setIsLocating(false);
      setTimeout(() => setGeoNotice(null), 5000);
    }
  };

  const handleOpenReportFromMap = (report: PetReport) => {
    if (!onSelectReport) return;
    if (isFullscreen) {
      setIsFullscreen(false);
    }
    onSelectReport(report);
  };

  const handleViewportChange = (center: [number, number], zoom: number) => {
    setMapCenter(center);
    setMapZoom(zoom);
  };

  const renderMapCanvas = (scrollWheel: boolean) => (
    <MapContainer
      center={mapCenter}
      zoom={mapZoom}
      scrollWheelZoom={scrollWheel}
      className="w-full h-full z-0"
      style={{ minHeight: '100%', width: '100%' }}
    >
      <MapViewportController
        flyTarget={flyTarget}
        invalidateTrigger={isFullscreen}
        onViewportChange={handleViewportChange}
      />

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
        const baseLat = report.coordinates?.lat ?? (DEFAULT_MAP_CENTER[0] + ((idx % 3) - 1) * 0.012);
        const baseLng = report.coordinates?.lng ?? (DEFAULT_MAP_CENTER[1] + (((idx + 1) % 3) - 1) * 0.012);
        const displayCoords = applyPrivacyOffset(baseLat, baseLng, report.id);
        const isLost = report.kind === 'lost';
        const circleColor = isLost ? '#F59E0B' : '#10B981';

        return (
          <div key={report.id}>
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
                        onClick={() => handleOpenReportFromMap(report)}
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

      {/* Marcadores diferenciados de avistamientos VALIDADOS (RF-26, RF-27, RB-10, RNF-11) */}
      {filteredValidatedSightings.map((sighting) => {
        const coords = sighting.ubicacionAproximada?.coordinates;
        if (!Array.isArray(coords) || coords.length < 2) return null;
        const baseLng = coords[0];
        const baseLat = coords[1];
        if (typeof baseLat !== 'number' || typeof baseLng !== 'number') return null;

        const displayCoords = applyPrivacyOffset(baseLat, baseLng, sighting.id);
        const parentReport = reportsById.get(sighting.reporteId);
        const petName =
          parentReport?.name ||
          sighting.reporte?.nombreMascota ||
          'Mascota reportada';

        return (
          <div key={`sighting-${sighting.id}`}>
            <Circle
              center={[displayCoords.lat, displayCoords.lng]}
              radius={PRIVACY_RADIUS_METERS}
              pathOptions={{
                color: '#3B82F6',
                fillColor: '#3B82F6',
                fillOpacity: 0.1,
                weight: 1.5,
                dashArray: '3, 4',
              }}
            />

            <Marker
              position={[displayCoords.lat, displayCoords.lng]}
              icon={createCustomPinIcon('sighting')}
            >
              <Popup className="petlink-map-popup">
                <div className="text-xs max-w-[220px] p-0.5 space-y-1.5">
                  {sighting.fotoUrl && !failedSightingPhotos[sighting.id] ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLightboxImage({
                          url: sighting.fotoUrl!,
                          alt: `Avistamiento de ${petName}`,
                          title: `Avistamiento validado · ${petName}`,
                        });
                      }}
                      aria-label={`Ampliar fotografía del avistamiento de ${petName}`}
                      className="group relative block h-24 w-full rounded-lg overflow-hidden mb-2 bg-gray-100 cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <img
                        src={sighting.fotoUrl}
                        alt={`Avistamiento de ${petName}`}
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                        loading="lazy"
                        onError={() =>
                          setFailedSightingPhotos((prev) => ({
                            ...prev,
                            [sighting.id]: true,
                          }))
                        }
                      />
                      <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-600 text-white tracking-wider uppercase shadow-sm">
                        AVISTAMIENTO VALIDADO
                      </span>
                      <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-semibold flex items-center gap-1 opacity-90 group-hover:opacity-100 group-hover:bg-black/80 transition-all shadow-xs">
                        <ZoomIn className="w-3 h-3" />
                        <span>Ampliar</span>
                      </span>
                    </button>
                  ) : (
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-600 text-white tracking-wider uppercase shadow-xs">
                      AVISTAMIENTO VALIDADO
                    </span>
                  )}

                  <h4 className="font-bold text-gray-900 text-sm">
                    Reporte: {petName}
                  </h4>

                  <p className="text-gray-700 text-[11px] leading-snug">
                    {sighting.observacion}
                  </p>

                  {sighting.caracteristicasObservadas && (
                    <p className="text-gray-500 text-[11px]">
                      <span className="font-semibold text-gray-700">Características:</span>{' '}
                      {sighting.caracteristicasObservadas}
                    </p>
                  )}

                  <p className="text-gray-400 text-[10px]">
                    Fecha: {new Date(sighting.eventDate).toLocaleDateString('es-MX')}
                  </p>

                  <div className="pt-1.5 border-t border-gray-100 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-gray-500 font-medium">
                      Zona aproximada (RNF-11)
                    </span>
                    {parentReport && onSelectReport && (
                      <button
                        type="button"
                        onClick={() => handleOpenReportFromMap(parentReport)}
                        className="text-[11px] font-semibold text-blue-700 hover:text-blue-800 underline shrink-0"
                      >
                        Ver reporte asociado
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
  );

  return (
    <div className={`relative isolate select-none ${className}`}>
      {/* Botones flotantes en el mapa compacto: Ampliar mapa y Mi ubicación */}
      <div className="absolute top-3 right-3 z-[1000] flex flex-col items-end gap-1.5">
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            title="Ampliar mapa a pantalla completa"
            className="bg-white/95 hover:bg-white text-gray-800 px-3 py-1.5 rounded-full shadow-md border border-gray-200 text-xs font-semibold flex items-center gap-1.5 transition-all hover:shadow-lg cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5 text-petlink-green-600" />
            <span>Ampliar mapa</span>
          </button>

          <button
            type="button"
            onClick={handleLocateUser}
            disabled={isLocating}
            title="Centrar en mi ubicación actual"
            className="bg-white/95 hover:bg-white text-gray-800 p-2 sm:px-3 sm:py-1.5 rounded-full shadow-md border border-gray-200 text-xs font-semibold flex items-center gap-1.5 transition-all hover:shadow-lg disabled:opacity-60 cursor-pointer"
          >
            {isLocating ? (
              <Loader2 className="w-4 h-4 animate-spin text-petlink-green-600" />
            ) : (
              <Navigation className="w-3.5 h-3.5 text-petlink-green-600" />
            )}
            <span className="hidden sm:inline">Mi ubicación</span>
          </button>
        </div>

        {geoNotice && !isFullscreen && (
          <div className="bg-gray-900/90 text-white text-[11px] px-2.5 py-1 rounded-lg shadow-lg max-w-[220px] text-right animate-in fade-in">
            {geoNotice}
          </div>
        )}
      </div>

      {/* Renderiza el mapa en su contenedor normal cuando el visor ampliado no está abierto */}
      {!isFullscreen && renderMapCanvas(false)}

      {/* Visor de mapa principal a pantalla completa mediante Portal */}
      {isFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[1500] bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in"
            role="dialog"
            aria-modal="true"
            aria-label="Mapa comunitario de mascotas a pantalla completa"
            onClick={(e) => {
              e.stopPropagation();
              setIsFullscreen(false);
            }}
          >
            <div
              className="bg-white rounded-3xl w-full max-w-7xl h-[94dvh] sm:h-[92dvh] flex flex-col overflow-hidden shadow-2xl border border-gray-200"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Encabezado del visor ampliado con filtros y controles */}
              <div className="px-4 py-3 sm:px-6 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-white">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-gray-900">
                    Mapa comunitario de reportes y avistamientos
                  </h3>
                  <p className="text-xs text-gray-500">
                    {filteredReports.length} reportes activos · {filteredValidatedSightings.length} avistamientos validados
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Chips de filtro de especie */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {MAP_CATEGORIES.map((filter) => (
                      <button
                        key={filter}
                        type="button"
                        onClick={() => handleCategorySelect(filter)}
                        className={`text-xs px-2.5 py-1 rounded-full font-semibold transition-colors shadow-xs cursor-pointer ${
                          activeCategory === filter
                            ? 'bg-petlink-green-600 text-white'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-200'
                        }`}
                      >
                        {filter}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleLocateUser}
                    disabled={isLocating}
                    className="px-3 py-1.5 rounded-full border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-800 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {isLocating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-petlink-green-600" />
                    ) : (
                      <Navigation className="w-3.5 h-3.5 text-petlink-green-600" />
                    )}
                    <span>Mi ubicación</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsFullscreen(false)}
                    aria-label="Cerrar mapa a pantalla completa"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>Cerrar</span>
                  </button>
                </div>
              </div>

              {/* Lienzo del mapa ampliado */}
              <div className="relative flex-1 min-h-0 w-full">
                {geoNotice && (
                  <div className="absolute top-3 right-3 z-[1000] bg-gray-900/90 text-white text-xs px-3 py-1.5 rounded-xl shadow-lg animate-in fade-in">
                    {geoNotice}
                  </div>
                )}
                {renderMapCanvas(true)}
              </div>

              {/* Leyenda inferior del visor ampliado (RNF-11, RB-11) */}
              <div className="bg-[#1E3F2A] px-4 py-2.5 sm:px-6 flex flex-wrap items-center justify-between gap-y-2 gap-x-4 text-xs text-white/90 shrink-0">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3.5 h-3.5 rounded-full bg-amber-500 flex items-center justify-center">
                      <AlertTriangle className="w-2 h-2 text-white" />
                    </div>
                    <span>Perdido</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 flex items-center justify-center">
                      <Check className="w-2 h-2 text-white stroke-[3]" />
                    </div>
                    <span>Encontrado</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3.5 h-3.5 rounded-full bg-blue-500 flex items-center justify-center">
                      <Eye className="w-2 h-2 text-white" />
                    </div>
                    <span>Avistamiento validado</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3.5 h-3.5 rounded-full bg-blue-600 border border-white flex items-center justify-center">
                      <MapPin className="w-2 h-2 text-white" />
                    </div>
                    <span>Mi ubicación</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-white/75">
                    <span className="w-3 h-3 rounded-full border border-dashed border-emerald-300 inline-block"></span>
                    <span>Zona aprox. (Privacidad RNF-11)</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsFullscreen(false)}
                  className="text-xs font-bold text-emerald-200 hover:text-white underline cursor-pointer"
                >
                  Salir de pantalla completa (Esc)
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Visor de imagen (Lightbox) para fotografía del avistamiento validado */}
      {lightboxImage &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[2000] bg-black/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={lightboxImage.title}
            onClick={(e) => {
              e.stopPropagation();
              setLightboxImage(null);
            }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxImage(null);
              }}
              aria-label="Cerrar imagen ampliada"
              className="absolute top-3 right-3 sm:top-5 sm:right-5 z-10 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 flex items-center justify-center transition-colors shadow-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div
              className="relative max-w-[95vw] sm:max-w-[88vw] max-h-[88vh] flex flex-col items-center gap-2.5"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={lightboxImage.url}
                alt={lightboxImage.alt}
                className="max-w-full max-h-[78vh] sm:max-h-[82vh] w-auto h-auto object-contain rounded-2xl shadow-2xl select-none"
              />
              <span className="px-3 py-1 rounded-full bg-black/70 text-white text-xs font-semibold border border-white/15 shadow-sm text-center">
                {lightboxImage.title}
              </span>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
