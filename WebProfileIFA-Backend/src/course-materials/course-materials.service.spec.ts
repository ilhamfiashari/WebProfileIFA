import { CourseMaterialsService } from './course-materials.service';

describe('CourseMaterialsService', () => {
  const prisma = {
    courseMaterialAccessGrant: {
      findUnique: jest.fn(),
    },
  };
  const service = new CourseMaterialsService(prisma as never);

  beforeEach(() => jest.clearAllMocks());

  describe('isEntitled', () => {
    const base = {
      id: 'mat-1',
      published: true,
      releaseAt: null,
      accessCodeEnabled: false,
    };

    it('rejects an unpublished material regardless of email', async () => {
      expect(
        await service.isEntitled({ ...base, published: false }, 'a@b.com'),
      ).toBe(false);
    });

    it('rejects a material whose release date is still in the future', async () => {
      const releaseAt = new Date(Date.now() + 60_000);
      expect(await service.isEntitled({ ...base, releaseAt }, 'a@b.com')).toBe(
        false,
      );
    });

    it('allows a material whose release date has already passed', async () => {
      const releaseAt = new Date(Date.now() - 60_000);
      expect(await service.isEntitled({ ...base, releaseAt })).toBe(true);
    });

    it('allows a published, ungated material with no email at all', async () => {
      expect(await service.isEntitled(base)).toBe(true);
    });

    it('rejects an access-code-gated material when no email is given', async () => {
      expect(
        await service.isEntitled({ ...base, accessCodeEnabled: true }),
      ).toBe(false);
      expect(
        prisma.courseMaterialAccessGrant.findUnique,
      ).not.toHaveBeenCalled();
    });

    it('rejects an access-code-gated material the email has no grant for', async () => {
      prisma.courseMaterialAccessGrant.findUnique.mockResolvedValue(null);

      expect(
        await service.isEntitled(
          { ...base, accessCodeEnabled: true },
          'a@b.com',
        ),
      ).toBe(false);
    });

    it('allows an access-code-gated material once the email has a grant', async () => {
      prisma.courseMaterialAccessGrant.findUnique.mockResolvedValue({
        id: 'grant-1',
      });

      expect(
        await service.isEntitled(
          { ...base, accessCodeEnabled: true },
          'a@b.com',
        ),
      ).toBe(true);
      expect(prisma.courseMaterialAccessGrant.findUnique).toHaveBeenCalledWith({
        where: { materialId_email: { materialId: 'mat-1', email: 'a@b.com' } },
      });
    });
  });
});
