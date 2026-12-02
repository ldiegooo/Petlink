import { MapPin } from 'lucide-react';
import { LocationPickerMap } from '../map/LocationPickerMap';
import { DEFAULT_MAP_CENTER } from '../../utils/geoUtils';

interface ModerationLocationFieldProps {
  /** Posición seleccionada en formato Leaflet `[lat, lng]`, o `null` si aún no hay punto. */
  position: [number, number] | null;
  onChange: (position: [number, number]) => void;
  referencia: string;
  onReferenciaChange: (value: string) => void;
  disabled?: boolean;
  idPrefix: string;
}

/**
 * Selector de ubicación reutilizando `LocationPickerMap` (Leaflet + OpenStreetMap).
 * El formulario convierte `[lat, lng]` a GeoJSON `[lng, lat]` antes de enviarlo.
 */
export const ModerationLocationField = ({
  position,
  onChange,
  referencia,
  onReferenciaChange,
  disabled = false,
  idPrefix,
}: ModerationLocationFieldProps) => (
  <div className="space-y-2">
    <p className="text-xs font-bold text-gray-800">Ubicación del hecho *</p>
    <div className={disabled ? 'pointer-events-none opacity-70' : ''}>
      <LocationPickerMap
        position={position ?? DEFAULT_MAP_CENTER}
        hasMarker={position !== null}
        onChange={onChange}
        variant="sighting"
        className="h-56 w-full"
      />
    </div>
    <p className="text-[11px] text-gray-600 flex items-center gap-1">
      <MapPin className="w-3.5 h-3.5 text-petlink-green-600 shrink-0" />
      {position
        ? `Punto seleccionado: ${position[0].toFixed(6)}, ${position[1].toFixed(6)}`
        : 'Toca el mapa o usa «Usar mi ubicación» para marcar el lugar.'}
    </p>
    <div className="space-y-1">
      <label htmlFor={`${idPrefix}-referencia`} className="text-[11px] font-semibold text-gray-700">
        Referencia del lugar (opcional)
      </label>
      <input
        id={`${idPrefix}-referencia`}
        type="text"
        maxLength={300}
        disabled={disabled}
        value={referencia}
        onChange={(e) => onReferenciaChange(e.target.value)}
        placeholder="Ej. Frente al parque, esquina con calle Morelos"
        className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-petlink-green-500 focus:outline-none"
      />
    </div>
  </div>
);
