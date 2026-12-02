import { Environment, validate } from './env.validation';

describe('EnvironmentVariables Validation (ACT-F03-02 & P0 Producción HTTPS)', () => {
  it('1. debe aplicar valores predeterminados seguros en desarrollo cuando no se proveen variables', () => {
    const result = validate({});
    expect(result.NODE_ENV).toBe(Environment.Development);
    expect(result.PORT).toBe(3000);
    expect(result.API_PREFIX).toBe('api/v1');
    expect(result.FRONTEND_URL).toBe('http://localhost:5173');
    expect(result.MONGODB_DB_NAME).toBe('petlink_mongo');
    expect(result.BACKEND_URL).toBeUndefined();
    expect(result.DATABASE_URL).toBeUndefined();
    expect(result.MONGODB_URI).toBeUndefined();
  });

  it('2. debe aceptar configuración válida HTTPS en producción cuando se proveen FRONTEND_URL y BACKEND_URL públicos', () => {
    const customConfig = {
      NODE_ENV: 'production',
      PORT: '8080',
      API_PREFIX: 'api/v2',
      FRONTEND_URL: 'https://petlink.org,https://app.petlink.org',
      BACKEND_URL: 'https://api.petlink.org',
    };

    const result = validate(customConfig);
    expect(result.NODE_ENV).toBe(Environment.Production);
    expect(result.PORT).toBe(8080);
    expect(result.API_PREFIX).toBe('api/v2');
    expect(result.FRONTEND_URL).toBe('https://petlink.org,https://app.petlink.org');
    expect(result.BACKEND_URL).toBe('https://api.petlink.org');
  });

  it('3. debe rechazar un valor no permitido en NODE_ENV', () => {
    expect(() =>
      validate({
        NODE_ENV: 'staging_invalido',
      }),
    ).toThrow(/NODE_ENV debe ser uno de: development, production, test/);
  });

  it('4. debe rechazar un valor no numérico en PORT', () => {
    expect(() =>
      validate({
        PORT: 'puerto_no_numerico',
      }),
    ).toThrow(/PORT debe ser un número entero válido/);
  });

  it('5. debe rechazar un puerto menor o igual a 0', () => {
    expect(() =>
      validate({
        PORT: '0',
      }),
    ).toThrow(/PORT debe ser mayor a 0/);
  });

  it('6. debe rechazar un puerto fuera de rango (> 65535)', () => {
    expect(() =>
      validate({
        PORT: '70000',
      }),
    ).toThrow(/PORT no puede ser mayor a 65535/);
  });

  it('7. debe mantener localhost permitido para FRONTEND_URL y BACKEND_URL en development y test', () => {
    const devResult = validate({
      NODE_ENV: 'development',
      FRONTEND_URL: 'http://localhost:5173',
      BACKEND_URL: 'http://localhost:3000',
    });
    expect(devResult.FRONTEND_URL).toBe('http://localhost:5173');
    expect(devResult.BACKEND_URL).toBe('http://localhost:3000');

    const testResult = validate({
      NODE_ENV: 'test',
    });
    expect(testResult.FRONTEND_URL).toBe('http://localhost:5173');
    expect(testResult.BACKEND_URL).toBeUndefined();
  });

  it('8. debe aceptar variables opcionales de persistencia/pagos en desarrollo', () => {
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

  it('9. debe ocultar valores sensibles y nunca imprimir secretos en errores de configuración', () => {
    const secretSample = 'super-secreto-no-imprimir-999';
    let capturedMessage = '';
    try {
      validate({
        NODE_ENV: 'production',
        DATABASE_URL: '',
        FRONTEND_URL: `http://usuario:${secretSample}@localhost:5173`,
      });
    } catch (err) {
      capturedMessage = (err as Error).message;
    }

    expect(capturedMessage).toMatch(/DATABASE_URL/);
    expect(capturedMessage).toMatch(/\[VALOR_CONFIDENCIAL_OCULTO\]/);
    expect(capturedMessage).not.toContain(secretSample);
  });

  it.each([
    [
      'FRONTEND_URL y BACKEND_URL ausentes en producción',
      { NODE_ENV: 'production' },
      /FRONTEND_URL[\s\S]*BACKEND_URL/,
    ],
    [
      'FRONTEND_URL con http:// en producción',
      {
        NODE_ENV: 'production',
        FRONTEND_URL: 'http://petlink.org',
        BACKEND_URL: 'https://api.petlink.org',
      },
      /FRONTEND_URL/,
    ],
    [
      'FRONTEND_URL con https://localhost en producción',
      {
        NODE_ENV: 'production',
        FRONTEND_URL: 'https://localhost:5173',
        BACKEND_URL: 'https://api.petlink.org',
      },
      /FRONTEND_URL/,
    ],
    [
      'BACKEND_URL ausente en producción',
      {
        NODE_ENV: 'production',
        FRONTEND_URL: 'https://petlink.org',
      },
      /BACKEND_URL/,
    ],
    [
      'BACKEND_URL con http:// en producción',
      {
        NODE_ENV: 'production',
        FRONTEND_URL: 'https://petlink.org',
        BACKEND_URL: 'http://api.petlink.org',
      },
      /BACKEND_URL/,
    ],
    [
      'BACKEND_URL con loopback 127.0.0.1 en producción',
      {
        NODE_ENV: 'production',
        FRONTEND_URL: 'https://petlink.org',
        BACKEND_URL: 'https://127.0.0.1:3000',
      },
      /BACKEND_URL/,
    ],
  ])(
    '10. bloquea arranque inseguro en producción (%s)',
    (_label, badProdConfig, expectedPattern) => {
      expect(() => validate(badProdConfig)).toThrow(expectedPattern);
    },
  );
});
