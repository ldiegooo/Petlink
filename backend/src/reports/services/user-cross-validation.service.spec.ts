import { ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UserCrossValidationService } from './user-cross-validation.service';

const UID = '6f1c2b8e-3a4d-4e5f-9a0b-1c2d3e4f5a6b';

describe('UserCrossValidationService (unit)', () => {
  const findUnique = jest.fn();
  const service = new UserCrossValidationService({
    user: { findUnique },
  } as unknown as PrismaService);

  beforeEach(() => findUnique.mockReset());

  it('true solo si el usuario existe y está activo', async () => {
    findUnique.mockResolvedValueOnce({ isActive: true });
    await expect(service.validateUserExists(UID)).resolves.toBe(true);
    expect(findUnique).toHaveBeenCalledWith({
      where: { supabaseUid: UID },
      select: { isActive: true },
    });
  });

  it('false si el usuario está inactivo o no existe', async () => {
    findUnique.mockResolvedValueOnce({ isActive: false });
    await expect(service.validateUserExists(UID)).resolves.toBe(false);
    findUnique.mockResolvedValueOnce(null);
    await expect(service.validateUserExists(UID)).resolves.toBe(false);
  });

  it.each(['', 'usr-test-001', 'test-123', 'demo-usr-abc'])(
    'ya no acepta IDs sintéticos sin consultar la BD (%p)',
    async (id) => {
      await expect(service.validateUserExists(id)).resolves.toBe(false);
      expect(findUnique).not.toHaveBeenCalled();
    },
  );

  it('error de PostgreSQL → ServiceUnavailableException', async () => {
    findUnique.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    await expect(service.validateUserExists(UID)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
