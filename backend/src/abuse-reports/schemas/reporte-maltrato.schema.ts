import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import {
  UbicacionGeoJSON,
  UbicacionGeoJSONSchema,
} from '../../reports/schemas/reporte-mascota.schema';
import { EstadoRevisionMaltrato } from '../enums/abuse-report-status.enum';

export type ReporteMaltratoDocument = HydratedDocument<ReporteMaltrato>;

@Schema({ _id: false })
export class ModeracionMaltrato {
  @Prop({ type: String, required: false, default: null })
  revisadoPor?: string | null;

  @Prop({ type: Date, required: false, default: null })
  fechaRevision?: Date | null;

  @Prop({ type: String, required: false, default: null })
  observaciones?: string | null;
}

export const ModeracionMaltratoSchema =
  SchemaFactory.createForClass(ModeracionMaltrato);

@Schema({
  collection: 'reportes_maltrato',
  timestamps: false, // creadoEn y actualizadoEn generados explícitamente en el servidor
})
export class ReporteMaltrato {
  @Prop({ type: String, required: true })
  usuarioId!: string;

  @Prop({ type: String, required: true })
  descripcion!: string;

  @Prop({ type: String, required: false, default: null })
  tipoSituacion?: string | null;

  @Prop({ type: UbicacionGeoJSONSchema, required: true })
  ubicacion!: UbicacionGeoJSON;

  @Prop({ type: Date, required: true })
  fechaReporte!: Date;

  @Prop({ type: [String], required: true, default: [] })
  evidencias!: string[];

  @Prop({
    type: String,
    required: true,
    enum: EstadoRevisionMaltrato,
    default: EstadoRevisionMaltrato.PENDIENTE,
  })
  estadoRevision!: EstadoRevisionMaltrato;

  @Prop({
    type: ModeracionMaltratoSchema,
    required: false,
    default: () => ({
      revisadoPor: null,
      fechaRevision: null,
      observaciones: null,
    }),
  })
  moderacion?: ModeracionMaltrato;

  @Prop({ type: Date, required: true })
  creadoEn!: Date;

  @Prop({ type: Date, required: true })
  actualizadoEn!: Date;

  @Prop({ type: Number, required: true, default: 1 })
  versionEsquema!: number;
}

export const ReporteMaltratoSchema =
  SchemaFactory.createForClass(ReporteMaltrato);

// Índices exactos según docs/PETLINK_MONGO.md Sección 3.3
ReporteMaltratoSchema.index(
  { ubicacion: '2dsphere' },
  { name: 'ubicacion_2dsphere' },
);
ReporteMaltratoSchema.index(
  { estadoRevision: 1, fechaReporte: -1 },
  { name: 'estadoRevision_1_fechaReporte_-1' },
);
ReporteMaltratoSchema.index(
  { usuarioId: 1, creadoEn: -1 },
  { name: 'usuarioId_1_creadoEn_-1' },
);
