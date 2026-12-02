import { TipoReporte } from '../enums/report-type.enum';
import { EstadoCaso } from '../enums/case-status.enum';
import { EstadoPublicacion } from '../enums/publication-status.enum';

/**
 * Precisión de redondeo geográfico para listados públicos (~1.1 km de retícula).
 * Consistente con `SightingsService` y `AiService` (RNF-11, RB-11).
 */
export const PUBLIC_GEO_DECIMAL_FACTOR = 100;

export interface PublicGeoPointDto {
  type: 'Point';
  coordinates: [number, number];
}

export interface PublicMascotaDetalleDto {
  nombre?: string;
  especie: string;
  raza?: string;
  color?: string;
  tamano?: string;
  sexo?: string;
  edadAproximada?: string;
  caracteristicasDistintivas?: string;
  fotos?: string[];
}

/**
 * DTO de respuesta pública minimizada para `GET /api/v1/reports` (RNF-11, RB-11).
 * Excluye explícitamente identificadores internos de propietario (`usuarioId`),
 * datos personales de contacto (`contactoReferencia`), coordenadas GPS exactas,
 * metadatos internos de verificación (`verificacionReunificacion`) y `versionEsquema`.
 */
export class PublicReportResponseDto {
  _id!: string;
  tipoReporte!: TipoReporte;
  mascota!: PublicMascotaDetalleDto;
  fechaEvento?: Date | string;
  ubicacion?: PublicGeoPointDto;
  ubicacionAproximada?: PublicGeoPointDto;
  estadoCaso?: EstadoCaso;
  estadoPublicacion?: EstadoPublicacion;
  descripcion?: string;
  creadoEn?: Date | string;
  actualizadoEn?: Date | string;
}

/**
 * Redondea un par GeoJSON `[longitud, latitud]` a 2 decimales (~1.1 km)
 * evitando normalizar `-0` y descartando coordenadas inválidas.
 */
export function approximateGeoCoordinates(
  coordinates?: readonly number[] | null,
): [number, number] | null {
  if (!Array.isArray(coordinates) || coordinates.length < 2) {
    return null;
  }

  const rawLng = Number(coordinates[0]);
  const rawLat = Number(coordinates[1]);

  if (
    !Number.isFinite(rawLng) ||
    !Number.isFinite(rawLat) ||
    rawLng < -180 ||
    rawLng > 180 ||
    rawLat < -90 ||
    rawLat > 90
  ) {
    return null;
  }

  const approxLng =
    Math.round(rawLng * PUBLIC_GEO_DECIMAL_FACTOR) / PUBLIC_GEO_DECIMAL_FACTOR;
  const approxLat =
    Math.round(rawLat * PUBLIC_GEO_DECIMAL_FACTOR) / PUBLIC_GEO_DECIMAL_FACTOR;

  return [
    Object.is(approxLng, -0) ? 0 : approxLng,
    Object.is(approxLat, -0) ? 0 : approxLat,
  ];
}

function sanitizePublicMascota(
  raw: Record<string, unknown> | undefined | null,
): PublicMascotaDetalleDto {
  const source = raw ?? {};
  const mascota: PublicMascotaDetalleDto = {
    especie: typeof source.especie === 'string' ? source.especie : '',
  };

  if (typeof source.nombre === 'string') mascota.nombre = source.nombre;
  if (typeof source.raza === 'string') mascota.raza = source.raza;
  if (typeof source.color === 'string') mascota.color = source.color;
  if (typeof source.tamano === 'string') mascota.tamano = source.tamano;
  if (typeof source.sexo === 'string') mascota.sexo = source.sexo;
  if (typeof source.edadAproximada === 'string') {
    mascota.edadAproximada = source.edadAproximada;
  }
  if (typeof source.caracteristicasDistintivas === 'string') {
    mascota.caracteristicasDistintivas = source.caracteristicasDistintivas;
  }
  if (Array.isArray(source.fotos)) {
    mascota.fotos = source.fotos.filter(
      (item): item is string => typeof item === 'string',
    );
  }

  return mascota;
}

/**
 * Proyecta un documento de `reportes_mascotas` hacia su representación pública segura.
 */
export function toPublicReportResponse(
  doc: Record<string, any>,
): PublicReportResponseDto {
  const approxCoords = approximateGeoCoordinates(doc?.ubicacion?.coordinates);
  const approxPoint: PublicGeoPointDto | undefined = approxCoords
    ? {
        type: 'Point',
        coordinates: approxCoords,
      }
    : undefined;

  const response: PublicReportResponseDto = {
    _id: String(doc._id ?? ''),
    tipoReporte: doc.tipoReporte as TipoReporte,
    mascota: sanitizePublicMascota(doc.mascota),
  };

  if (doc.fechaEvento !== undefined) response.fechaEvento = doc.fechaEvento;
  if (approxPoint) {
    response.ubicacion = approxPoint;
    response.ubicacionAproximada = {
      type: 'Point',
      coordinates: [...approxPoint.coordinates] as [number, number],
    };
  }
  if (doc.estadoCaso !== undefined) response.estadoCaso = doc.estadoCaso;
  if (doc.estadoPublicacion !== undefined) {
    response.estadoPublicacion = doc.estadoPublicacion;
  }
  if (typeof doc.descripcion === 'string') {
    response.descripcion = doc.descripcion;
  }
  if (doc.creadoEn !== undefined) response.creadoEn = doc.creadoEn;
  if (doc.actualizadoEn !== undefined) {
    response.actualizadoEn = doc.actualizadoEn;
  }

  return response;
}
