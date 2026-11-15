import { Environment, validate } from './env.validation';

describe('EnvironmentVariables Validation (ACT-F03-02)', () => {
  it('1. debe aplicar valores predeterminados seguros cuando no se proveen variables (objeto vacío)', () => {
    const result = validate({});
    expect(result.NODE_ENV).toBe(Environment.Development);
    expect(result.PORT).toBe(3000);
    expect(result.API_PREFIX).toBe('api/v1');
    expect(result.FRONTEND_URL).toBe('http://localhost:5173');
    expect(result.MONGODB_DB_NAME).toBe('petlink_mongo');
    expect(result.DATABASE_URL).toBeUndefined();
    expect(result.MONGODB_URI).toBeUndefined();
  });

  it('2. debe permitir sobrescribir valores predeterminados con variables explícitas válidas y convertir tipos', () => {
    const customConfig = {
      NODE_ENV: 'production',
      PORT: '8080',
      API_PREFIX: 'api/v2',
      FRONTEND_URL: 'https://petlink.org',
    };

    const result = validate(customConfig);
    expect(result.NODE_ENV).toBe(Environment.Production);
    expect(result.PORT).toBe(8080);
    expect(result.API_PREFIX).toBe('api/v2');
    expect(result.FRONTEND_URL).toBe('https://petlink.org');
  });

  it('3. debe rechazar un valor no permitido en NODE_ENV', () => {
    const invalidConfig = {
      NODE_ENV: 'staging_invalido',
    };

    expect(() => validate(invalidConfig)).toThrow(
      /NODE_ENV debe ser uno de: development, production, test/,
    );
  });

  it('4. debe rechazar un valor no numérico en PORT', () => {
    const invalidConfig = {
      PORT: 'puerto_no_numerico',
    };

    expect(() => validate(invalidConfig)).toThrow(
      /PORT debe ser un número entero válido/,
    );
  });

  it('5. debe rechazar un puerto menor o igual a 0', () => {
    const invalidConfig = {
      PORT: '0',
    };

    expect(() => validate(invalidConfig)).toThrow(/PORT debe ser mayor a 0/);
  });

  it('6. debe rechazar un puerto fuera de rango (> 65535)', () => {
    const invalidConfig = {
      PORT: '70000',
    };

    expect(() => validate(invalidConfig)).toThrow(
      /PORT no puede ser mayor a 65535/,
    );
  });

  it('7. no debe requerir variables de integraciones futuras aún no implementadas (MongoDB, Supabase, Mercado Pago)', () => {
    const result = validate({});
    expect(result.DATABASE_URL).toBeUndefined();
    expect(result.DIRECT_URL).toBeUndefined();
    expect(result.SUPABASE_URL).toBeUndefined();
    expect(result.SUPABASE_JWT_SECRET).toBeUndefined();
    expect(result.MONGODB_URI).toBeUndefined();
    expect(result.MERCADO_PAGO_ACCESS_TOKEN).toBeUndefined();
  });

  it('8. debe aceptar variables de integraciones futuras cuando se proporcionan opcionalmente', () => {
    const configWithOptionals = {
      DATABASE_URL: 'postgresql://postgres:test@localhost:5432/petlink',
      MONGODB_URI: 'mongodb://localhost:27017/petlink_mongo',
      MERCADO_PAGO_ACCESS_TOKEN: 'TEST-TOKEN-123',
    };

    const result = validate(configWithOptionals);
    expect(result.DATABASE_URL).toBe(
      'postgresql://postgres:test@localhost:5432/petlink',
    );
    expect(result.MONGODB_URI).toBe('mongodb://localhost:27017/petlink_mongo');
    expect(result.MERCADO_PAGO_ACCESS_TOKEN).toBe('TEST-TOKEN-123');
  });

  it('9. debe ocultar el valor de variables sensibles en los mensajes de error para prevenir fugas en logs', () => {
    const invalidSensitiveConfig = {
      DATABASE_URL: '',
    };

    expect(() => validate(invalidSensitiveConfig)).toThrow(/DATABASE_URL/);
    expect(() => validate(invalidSensitiveConfig)).toThrow(
      /\[VALOR_CONFIDENCIAL_OCULTO\]/,
    );
  });
});
