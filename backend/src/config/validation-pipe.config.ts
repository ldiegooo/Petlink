import { ValidationPipe, ValidationPipeOptions } from '@nestjs/common';

/**
 * Configuración global única de `ValidationPipe` compartida entre `main.ts`
 * y las suites de prueba para garantizar paridad estricta con producción:
 * - `whitelist: true`: conserva únicamente propiedades declaradas con decoradores de validación.
 * - `forbidNonWhitelisted: true`: rechaza con HTTP 400 cualquier propiedad no permitida (RB-07, RB-10).
 * - `transform: true`: convierte tipos primitivos e instancias de DTO según metadatos.
 */
export const GLOBAL_VALIDATION_PIPE_OPTIONS: ValidationPipeOptions = {
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
};

export function createGlobalValidationPipe(): ValidationPipe {
  return new ValidationPipe(GLOBAL_VALIDATION_PIPE_OPTIONS);
}
