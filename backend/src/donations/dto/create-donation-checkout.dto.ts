import {
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * DTO para iniciar una preferencia de donación vía Mercado Pago
 * (RF-16, RNF-02, RB-01). No acepta datos de tarjeta ni CVV.
 */
export class CreateDonationCheckoutDto {
  @IsUUID('4', { message: 'shelterId debe ser un UUID v4 válido' })
  shelterId!: string;

  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'amount debe ser un número con máximo 2 decimales' },
  )
  @Min(20, { message: 'El monto mínimo de donación es de $20 MXN' })
  @Max(100000, { message: 'El monto máximo por donación es de $100,000 MXN' })
  amount!: number;

  @IsOptional()
  @IsString({ message: 'message debe ser una cadena de texto' })
  @MaxLength(200, {
    message: 'El mensaje de apoyo no puede exceder 200 caracteres',
  })
  message?: string;
}
