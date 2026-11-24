import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import {
  UbicacionGeoJSON,
  UbicacionGeoJSONSchema,
} from '../../reports/schemas/reporte-mascota.schema';
import { EstadoRevisionAvistamiento } from '../enums/review-status.enum';

export type AvistamientoDocument = HydratedDocument<Avistamiento>;

@Schema({
  collection: 'avistamientos',
  timestamps: false, // capturedAt y creadoEn se generan explícitamente en el servidor
})
export class Avistamiento {
  @Prop({ type: Types.ObjectId, ref: 'ReporteMascota', required: true })
  reporteId!: Types.ObjectId;

  @Prop({ type: String, required: true })
  usuarioId!: string;

  @Prop({ type: String, required: true })
  observacion!: string;

  @Prop({ type: String, required: false })
  caracteristicasObservadas?: string;

  @Prop({ type: UbicacionGeoJSONSchema, required: true })
  ubicacion!: UbicacionGeoJSON;

  @Prop({ type: Date, required: true })
  eventDate!: Date;

  @Prop({ type: Date, required: true })
  capturedAt!: Date;

  @Prop({ type: [String], required: true })
  evidencia!: string[];

  @Prop({
    type: String,
    required: true,
    enum: EstadoRevisionAvistamiento,
    default: EstadoRevisionAvistamiento.PENDIENTE,
  })
  estadoRevision!: EstadoRevisionAvistamiento;

  @Prop({ type: String, required: false, default: null })
  revisadoPor?: string | null;

  @Prop({ type: Date, required: false, default: null })
  fechaRevision?: Date | null;

  @Prop({ type: String, required: false, default: null })
  observacionesRevision?: string | null;

  @Prop({ type: Date, required: true })
  creadoEn!: Date;

  @Prop({ type: Number, required: true, default: 1 })
  versionEsquema!: number;
}

export const AvistamientoSchema = SchemaFactory.createForClass(Avistamiento);

// Índices exactos según docs/Petlink_Mongo.md Sección 3.2
AvistamientoSchema.index({ ubicacion: '2dsphere' }, { name: 'ubicacion_2dsphere' });
AvistamientoSchema.index(
  { reporteId: 1, capturedAt: -1 },
  { name: 'reporteId_1_capturedAt_-1' },
);
AvistamientoSchema.index(
  { usuarioId: 1, capturedAt: -1 },
  { name: 'usuarioId_1_capturedAt_-1' },
);
AvistamientoSchema.index(
  { estadoRevision: 1, capturedAt: -1 },
  { name: 'estadoRevision_1_capturedAt_-1' },
);
