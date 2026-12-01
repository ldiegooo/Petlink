import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import {
  UbicacionGeoJSON,
  UbicacionGeoJSONSchema,
} from '../../reports/schemas/reporte-mascota.schema';
import {
  EstadoRecepcionRetiroIndebido,
  EstadoRevisionRetiroIndebido,
} from '../enums/unlawful-removal.enums';

export type DenunciaRetiroIndebidoDocument =
  HydratedDocument<DenunciaRetiroIndebido>;

@Schema({ _id: false })
export class PersonaSenalada {
  @Prop({ type: String, required: false, default: null })
  usuarioId?: string | null;

  @Prop({ type: String, required: true })
  descripcion!: string;
}

export const PersonaSenaladaSchema =
  SchemaFactory.createForClass(PersonaSenalada);

@Schema({ _id: false })
export class RevisionRetiroIndebido {
  @Prop({ type: String, required: false, default: null })
  revisadoPor?: string | null;

  @Prop({ type: Date, required: false, default: null })
  fechaRevision?: Date | null;

  @Prop({ type: String, required: false, default: null })
  observaciones?: string | null;
}

export const RevisionRetiroIndebidoSchema = SchemaFactory.createForClass(
  RevisionRetiroIndebido,
);

@Schema({
  collection: 'denuncias_retiro_indebido',
  timestamps: false, // creadoEn y actualizadoEn generados explícitamente en el servidor
})
export class DenunciaRetiroIndebido {
  @Prop({ type: String, required: true })
  denuncianteId!: string;

  @Prop({ type: PersonaSenaladaSchema, required: true })
  personaSenalada!: PersonaSenalada;

  @Prop({ type: String, required: true })
  descripcion!: string;

  @Prop({ type: Date, required: true })
  fechaEvento!: Date;

  @Prop({ type: UbicacionGeoJSONSchema, required: true })
  ubicacion!: UbicacionGeoJSON;

  @Prop({ type: [String], required: true, default: [] })
  evidencias!: string[];

  @Prop({
    type: String,
    required: true,
    enum: EstadoRecepcionRetiroIndebido,
    default: EstadoRecepcionRetiroIndebido.RECIBIDA,
  })
  estadoRecepcion!: EstadoRecepcionRetiroIndebido;

  @Prop({
    type: String,
    required: true,
    enum: EstadoRevisionRetiroIndebido,
    default: EstadoRevisionRetiroIndebido.PENDIENTE,
  })
  estadoRevision!: EstadoRevisionRetiroIndebido;

  @Prop({ type: String, required: false, default: 'SIN_RESOLVER' })
  estadoResolucion?: string;

  @Prop({
    type: RevisionRetiroIndebidoSchema,
    required: false,
    default: () => ({
      revisadoPor: null,
      fechaRevision: null,
      observaciones: null,
    }),
  })
  revision?: RevisionRetiroIndebido;

  @Prop({ type: Date, required: true })
  creadoEn!: Date;

  @Prop({ type: Date, required: true })
  actualizadoEn!: Date;

  @Prop({ type: Number, required: true, default: 1 })
  versionEsquema!: number;
}

export const DenunciaRetiroIndebidoSchema = SchemaFactory.createForClass(
  DenunciaRetiroIndebido,
);

// Índices exactos según docs/PETLINK_MONGO.md Sección 3.5
DenunciaRetiroIndebidoSchema.index(
  { ubicacion: '2dsphere' },
  { name: 'ubicacion_2dsphere' },
);
DenunciaRetiroIndebidoSchema.index(
  { denuncianteId: 1, creadoEn: -1 },
  { name: 'denuncianteId_1_creadoEn_-1' },
);
DenunciaRetiroIndebidoSchema.index(
  { estadoRevision: 1, creadoEn: -1 },
  { name: 'estadoRevision_1_creadoEn_-1' },
);
