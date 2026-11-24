import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import {
  EstadoIntervencion,
  ModalidadIntervencion,
  TipoRegistroIntervencion,
} from '../enums/intervention.enums';

export type IntervencionRescateDocument = HydratedDocument<IntervencionRescate>;

@Schema({ _id: false })
export class InvitacionIntervencion {
  @Prop({ type: String, required: true })
  rescatistaId!: string;

  @Prop({
    type: String,
    required: true,
    enum: ['PENDIENTE', 'ACEPTADA', 'RECHAZADA'],
    default: 'PENDIENTE',
  })
  estado!: string;

  @Prop({ type: Date, required: true })
  fechaInvitacion!: Date;

  @Prop({ type: Date, required: false, default: null })
  fechaRespuesta?: Date | null;
}

export const InvitacionIntervencionSchema = SchemaFactory.createForClass(
  InvitacionIntervencion,
);

@Schema({ _id: false })
export class SustitucionIntervencion {
  @Prop({ type: String, required: true })
  saleId!: string;

  @Prop({ type: String, required: true })
  entraId!: string;

  @Prop({ type: String, required: true })
  autorizadoPorId!: string;

  @Prop({ type: Date, required: true })
  fecha!: Date;

  @Prop({ type: String, required: true })
  motivo!: string;
}

export const SustitucionIntervencionSchema = SchemaFactory.createForClass(
  SustitucionIntervencion,
);

@Schema({ _id: false })
export class HistorialIntervencion {
  @Prop({ type: String, required: true })
  estado!: string;

  @Prop({ type: String, required: true })
  actorId!: string;

  @Prop({ type: Date, required: true })
  fecha!: Date;

  @Prop({ type: String, required: false })
  detalle?: string;
}

export const HistorialIntervencionSchema = SchemaFactory.createForClass(
  HistorialIntervencion,
);

@Schema({
  collection: 'intervenciones_rescate',
  timestamps: false, // creadoEn y actualizadoEn generados en servidor
})
export class IntervencionRescate {
  @Prop({ type: Types.ObjectId, ref: 'ReporteMascota', required: true })
  reporteId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'IntervencionRescate', default: null })
  intervencionOrigenId?: Types.ObjectId | null;

  @Prop({ type: String, required: true, enum: ModalidadIntervencion })
  modalidad!: ModalidadIntervencion;

  @Prop({
    type: String,
    required: true,
    enum: TipoRegistroIntervencion,
    default: TipoRegistroIntervencion.ORDINARIO,
  })
  tipoRegistro!: TipoRegistroIntervencion;

  @Prop({ type: String, required: true })
  responsableId!: string;

  @Prop({ type: String, default: null })
  refugioId?: string | null;

  @Prop({ type: [String], required: true })
  rescatistas!: string[];

  @Prop({ type: [InvitacionIntervencionSchema], default: [] })
  invitaciones!: InvitacionIntervencion[];

  @Prop({ type: [SustitucionIntervencionSchema], default: [] })
  sustituciones!: SustitucionIntervencion[];

  @Prop({
    type: String,
    required: true,
    enum: EstadoIntervencion,
    default: EstadoIntervencion.ACTIVA,
  })
  estado!: EstadoIntervencion;

  @Prop({ type: String, required: true })
  descripcion!: string;

  @Prop({ type: String, default: null })
  resultado?: string | null;

  @Prop({ type: String, default: null })
  motivoCancelacion?: string | null;

  @Prop({ type: Date, required: true })
  fechaEvento!: Date;

  @Prop({ type: String, default: null })
  motivoRegistroPosterior?: string | null;

  @Prop({ type: [String], default: [] })
  evidencias!: string[];

  @Prop({ type: [HistorialIntervencionSchema], default: [] })
  historial!: HistorialIntervencion[];

  @Prop({ type: Date, required: true })
  creadoEn!: Date;

  @Prop({ type: Date, required: true })
  actualizadoEn!: Date;

  @Prop({ type: Number, required: true, default: 1 })
  versionEsquema!: number;
}

export const IntervencionRescateSchema =
  SchemaFactory.createForClass(IntervencionRescate);

// Índices exactos según docs/Petlink_Mongo.md Sección 3.4
IntervencionRescateSchema.index(
  { reporteId: 1, estado: 1, creadoEn: -1 },
  { name: 'reporteId_1_estado_1_creadoEn_-1' },
);
IntervencionRescateSchema.index(
  { responsableId: 1, creadoEn: -1 },
  { name: 'responsableId_1_creadoEn_-1' },
);
IntervencionRescateSchema.index(
  { refugioId: 1, estado: 1, creadoEn: -1 },
  { name: 'refugioId_1_estado_1_creadoEn_-1' },
);
IntervencionRescateSchema.index(
  { intervencionOrigenId: 1 },
  { name: 'intervencionOrigenId_1' },
);
