import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { TipoReporte } from '../enums/report-type.enum';
import { EstadoCaso } from '../enums/case-status.enum';
import { EstadoPublicacion } from '../enums/publication-status.enum';

export type ReporteMascotaDocument = HydratedDocument<ReporteMascota>;

@Schema({ _id: false })
export class UbicacionGeoJSON {
  @Prop({ type: String, required: true, enum: ['Point'], default: 'Point' })
  type!: string;

  @Prop({ type: [Number], required: true })
  coordinates!: number[]; // [longitud, latitud]
}

export const UbicacionGeoJSONSchema = SchemaFactory.createForClass(UbicacionGeoJSON);

@Schema({ _id: false })
export class MascotaDetalle {
  @Prop({ type: String, required: false })
  nombre?: string;

  @Prop({ type: String, required: true })
  especie!: string;

  @Prop({ type: String, required: false })
  raza?: string;

  @Prop({ type: String, required: false })
  color?: string;

  @Prop({ type: String, required: false })
  tamano?: string;

  @Prop({ type: String, required: false, enum: ['MACHO', 'HEMBRA', 'DESCONOCIDO'] })
  sexo?: string;

  @Prop({ type: String, required: false })
  edadAproximada?: string;

  @Prop({ type: String, required: false })
  caracteristicasDistintivas?: string;

  @Prop({ type: [String], default: [] })
  fotos!: string[];
}

export const MascotaDetalleSchema = SchemaFactory.createForClass(MascotaDetalle);

@Schema({
  collection: 'reportes_mascotas',
  timestamps: false, // Gestionados explícitamente en el servidor
})
export class ReporteMascota {
  @Prop({ type: String, required: true })
  usuarioId!: string;

  @Prop({ type: String, required: true, enum: TipoReporte })
  tipoReporte!: TipoReporte;

  @Prop({ type: MascotaDetalleSchema, required: true })
  mascota!: MascotaDetalle;

  @Prop({ type: Date, required: true })
  fechaEvento!: Date;

  @Prop({ type: UbicacionGeoJSONSchema, required: true })
  ubicacion!: UbicacionGeoJSON;

  @Prop({ type: String, required: true, enum: EstadoCaso })
  estadoCaso!: EstadoCaso;

  @Prop({ type: String, required: true, enum: EstadoPublicacion, default: EstadoPublicacion.ACTIVO })
  estadoPublicacion!: EstadoPublicacion;

  @Prop({ type: String, required: false })
  descripcion?: string;

  @Prop({ type: String, required: false })
  contactoReferencia?: string;

  @Prop({ type: Date, required: true })
  creadoEn!: Date;

  @Prop({ type: Date, required: true })
  actualizadoEn!: Date;

  @Prop({ type: Number, required: true, default: 1 })
  versionEsquema!: number;
}

export const ReporteMascotaSchema = SchemaFactory.createForClass(ReporteMascota);

// Índices definidos exactamente según Petlink_Mongo.md Sección 3.1
ReporteMascotaSchema.index({ ubicacion: '2dsphere' }, { name: 'ubicacion_2dsphere' });
ReporteMascotaSchema.index({ usuarioId: 1, creadoEn: -1 }, { name: 'usuarioId_1_creadoEn_-1' });
ReporteMascotaSchema.index(
  {
    tipoReporte: 1,
    estadoCaso: 1,
    estadoPublicacion: 1,
    fechaEvento: -1,
  },
  { name: 'tipoReporte_1_estadoCaso_1_estadoPublicacion_1_fechaEvento_-1' },
);
