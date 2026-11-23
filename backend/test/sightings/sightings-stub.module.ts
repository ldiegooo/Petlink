/**
 * sightings-stub.module.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Módulo STUB para pruebas de TAREA-S3-14 (ACT-F16-05).
 *
 * PROPÓSITO (Capa A — Estrategia Híbrida):
 *   Este stub registra los endpoints de avistamientos con la estructura de
 *   privacidad aprobada ANTES de que INT-2 entregue TAREA-S3-05. Cuando INT-2
 *   suba el módulo real, basta con sustituir este import en la suite por el
 *   SightingsModule real. Los 20 casos de prueba son 100% reutilizables.
 *
 * CONTRATO DE PRIVACIDAD que este stub implementa (RNF-11, RB-10, RB-11, RF-26):
 *   - El campo `informanteId` NUNCA aparece en la respuesta pública.
 *   - El campo `ubicacion.coordinates` (exactas) NUNCA aparece en la respuesta.
 *   - En su lugar se expone `zonaAproximada` con `centroide` y `radioMetros`.
 *   - La creación requiere JWT válido; la moderación requiere rol RESCATISTA.
 *   - El `informanteId` se extrae ÚNICAMENTE del token JWT, nunca del body.
 *
 * NOTA: SP-08 y SP-09 están marcados como `pending` en la suite porque
 *   requieren acceso real a MongoDB para comparar coordenadas exactas vs.
 *   centroide ofuscado. Se activarán en la Capa B (integración real).
 * ─────────────────────────────────────────────────────────────────────────────
 */

import * as crypto from 'crypto';
import {
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, AuthenticatedUser } from '../../src/auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../../src/auth/roles.guard';
import { CurrentUser } from '../../src/auth/current-user.decorator';

// ─── Enums locales del stub ───────────────────────────────────────────────────

export type SightingStatus = 'PENDIENTE' | 'VALIDADO' | 'DESCARTADO';

// ─── Interfaces internas (no expuestas) ──────────────────────────────────────

interface InternalSighting {
  _id: string;
  reporteId: string;
  /** ID real del informante — solo para uso interno de rescate. NUNCA en resp. pública. */
  informanteId: string;
  descripcion: string;
  foto: string | null;
  /** Coordenada exacta — solo para uso interno de rescate. NUNCA en resp. pública. */
  ubicacionExacta: { type: 'Point'; coordinates: [number, number] };
  capturedAt: string;
  creadoEn: string;
  estado: SightingStatus;
}

/** Estructura pública de respuesta que cumple RNF-11, RB-10, RB-11. */
interface PublicSighting {
  _id: string;
  reporteId: string;
  /** RB-10: informante oculto bajo alias anónimo o UUID genérico. */
  informante: 'Anónimo';
  descripcion: string;
  foto: string | null;
  /** RB-11: coordenadas exactas sustituidas por zona aproximada. */
  zonaAproximada: {
    centroide: { lat: number; lng: number };
    radioMetros: number;
  };
  capturedAt: string;
  creadoEn: string;
  estado: SightingStatus;
}

// ─── Offset de privacidad (privacy offset) ───────────────────────────────────

const PRIVACY_RADIUS_METROS = 800;

/**
 * Aplica un desplazamiento aleatorio de ±~500 m sobre las coordenadas exactas
 * para generar el centroide de zona aproximada (RNF-11, RB-11).
 * El radio de visualización se fija en PRIVACY_RADIUS_METROS.
 */
function buildZonaAproximada(coords: [number, number]): PublicSighting['zonaAproximada'] {
  // Desplazamiento de ~0.004° ≈ 400–450 m (conservador, siempre diferente)
  const deltaLat = (Math.random() - 0.5) * 0.008;
  const deltaLng = (Math.random() - 0.5) * 0.008;
  return {
    centroide: {
      lat: parseFloat((coords[1] + deltaLat).toFixed(5)),
      lng: parseFloat((coords[0] + deltaLng).toFixed(5)),
    },
    radioMetros: PRIVACY_RADIUS_METROS,
  };
}

/** Proyecta el documento interno hacia la forma pública (sin datos privados). */
function toPublic(s: InternalSighting): PublicSighting {
  return {
    _id: s._id,
    reporteId: s.reporteId,
    informante: 'Anónimo',          // RB-10: alias fijo
    descripcion: s.descripcion,
    foto: s.foto,
    zonaAproximada: buildZonaAproximada(s.ubicacionExacta.coordinates), // RB-11
    capturedAt: s.capturedAt,
    creadoEn: s.creadoEn,
    estado: s.estado,
  };
}

// ─── Almacén en memoria del stub ──────────────────────────────────────────────

/**
 * Base de datos en memoria del stub.
 * Exportada para que los tests puedan hacer seed y verificaciones directas.
 */
export class SightingsInMemoryStore {
  readonly sightings: InternalSighting[] = [];
  /** IDs de reportes activos conocidos (simula la colección reportes_mascotas). */
  readonly activeReportIds: Set<string> = new Set();
  /** IDs de reportes cerrados conocidos. */
  readonly closedReportIds: Set<string> = new Set();
}

// ─── Servicio stub ────────────────────────────────────────────────────────────

@Injectable()
export class SightingsStubService {
  constructor(public readonly store: SightingsInMemoryStore) {}

  /**
   * Crea un avistamiento.
   * - Valida que el reporteId esté activo (RF-26, RB-10).
   * - Genera creadoEn en servidor (RB-07).
   * - El informanteId se toma del token (jamás del body).
   * - La respuesta NO incluye informanteId ni coordenadas exactas.
   */
  create(
    body: { reporteId: string; descripcion: string; foto?: string; lat: number; lng: number; capturedAt?: string },
    informanteId: string,
  ): PublicSighting {
    if (this.store.closedReportIds.has(body.reporteId)) {
      throw new ConflictException(
        'No se puede registrar un avistamiento en un reporte cerrado.',
      );
    }
    if (!this.store.activeReportIds.has(body.reporteId)) {
      throw new NotFoundException(
        `El reporte con id "${body.reporteId}" no fue encontrado o no está activo.`,
      );
    }

    const now = new Date().toISOString();
    const doc: InternalSighting = {
      _id: crypto.randomUUID(),
      reporteId: body.reporteId,
      informanteId,                           // ← solo almacenado internamente
      descripcion: body.descripcion,
      foto: body.foto ?? null,
      ubicacionExacta: {
        type: 'Point',
        coordinates: [body.lng, body.lat],    // ← GeoJSON: [lng, lat]
      },
      capturedAt: body.capturedAt ?? now,
      creadoEn: now,                          // ← generado por el servidor
      estado: 'PENDIENTE',
    };
    this.store.sightings.push(doc);

    return toPublic(doc);  // ← campos privados nunca llegan al cliente
  }

  /** Lista avistamientos de un reporte (paginados, proyección pública). */
  findByReport(reporteId: string): PublicSighting[] {
    return this.store.sightings
      .filter((s) => s.reporteId === reporteId)
      .map(toPublic);
  }

  /** Obtiene un avistamiento por id (proyección pública). */
  findOne(id: string): PublicSighting {
    const found = this.store.sightings.find((s) => s._id === id);
    if (!found) {
      throw new NotFoundException(`Avistamiento "${id}" no encontrado.`);
    }
    return toPublic(found);
  }

  /**
   * Modera un avistamiento (TAREA-S3-06).
   * Solo RESCATISTA o ADMINISTRADOR pueden hacer esto (guard en el controlador).
   */
  review(
    id: string,
    body: { estado: SightingStatus; motivo?: string },
  ): PublicSighting {
    const found = this.store.sightings.find((s) => s._id === id);
    if (!found) {
      throw new NotFoundException(`Avistamiento "${id}" no encontrado.`);
    }
    found.estado = body.estado;
    return toPublic(found);
  }
}

// ─── Controlador stub ─────────────────────────────────────────────────────────

@Controller('sightings')
export class SightingsStubController {
  constructor(private readonly service: SightingsStubService) {}

  /**
   * POST /api/v1/sightings
   * Requiere JWT válido (RF-26). El informanteId viene del token.
   */
  @Post()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() body: { reporteId: string; descripcion: string; foto?: string; lat: number; lng: number; capturedAt?: string },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.create(body, user.sub);
  }

  /**
   * GET /api/v1/reports/:id/sightings
   * Endpoint público (RF-26, CU-06). Sin autenticación.
   */
  @Get('/by-report/:reporteId')
  findByReport(@Param('reporteId') reporteId: string): PublicSighting[] {
    return this.service.findByReport(reporteId);
  }

  /**
   * GET /api/v1/sightings/:id
   * Endpoint público de detalle. Sin autenticación.
   */
  @Get(':id')
  findOne(@Param('id') id: string): PublicSighting {
    return this.service.findOne(id);
  }

  /**
   * PATCH /api/v1/sightings/:id/review
   * Moderación: requiere JWT + rol RESCATISTA o ADMINISTRADOR (RF-27, TAREA-S3-06).
   */
  @Patch(':id/review')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RESCATISTA', 'ADMINISTRADOR')
  @HttpCode(HttpStatus.OK)
  review(
    @Param('id') id: string,
    @Body() body: { estado: SightingStatus; motivo?: string },
  ): PublicSighting {
    return this.service.review(id, body);
  }
}

// ─── Módulo stub ──────────────────────────────────────────────────────────────

@Module({
  controllers: [SightingsStubController],
  providers: [SightingsInMemoryStore, SightingsStubService],
  exports: [SightingsInMemoryStore, SightingsStubService],
})
export class SightingsStubModule {}

