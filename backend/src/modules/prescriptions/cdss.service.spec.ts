import { Test, TestingModule } from '@nestjs/testing';
import { CdssService } from './cdss.service';
import { AllergySeverity, PetSpecies, PetGender, PetStatus } from '../pets/schemas/pet.schema';
import { CDSSStatus } from './schemas/prescription.schema';

describe('CdssService', () => {
  let cdssService: CdssService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CdssService],
    }).compile();

    cdssService = module.get<CdssService>(CdssService);
  });

  it('should be defined', () => {
    expect(cdssService).toBeDefined();
  });

  describe('validateMedicationForPet', () => {
    const mockPet = {
      name: 'Mimi',
      species: PetSpecies.CAT,
      gender: PetGender.FEMALE,
      status: PetStatus.ACTIVE,
      allergyRecords: [] as any[],
    } as any;

    const mockMedication = {
      name: 'Amoxicillin Vet 250mg',
      activeComponents: ['Amoxicillin'],
      excipients: ['Lactose', 'Magnesium Stearate'],
    } as any;

    it('should be SAFE if there are no allergies', () => {
      const pet = { ...mockPet, allergyRecords: [] };
      const result = cdssService.validateMedicationForPet(pet, mockMedication);

      expect(result.cdssStatus).toBe(CDSSStatus.SAFE);
      expect(result.requiresOverrideReason).toBe(false);
      expect(result.canPrescribe).toBe(true);
      expect(result.conflictPairs).toHaveLength(0);
    });

    it('should CRITICAL_BLOCK if there is a CRITICAL active component allergy', () => {
      const pet = {
        ...mockPet,
        allergyRecords: [
          {
            substance: 'Amoxicillin',
            severity: AllergySeverity.CRITICAL,
          },
        ],
      };
      const result = cdssService.validateMedicationForPet(pet, mockMedication);

      expect(result.cdssStatus).toBe(CDSSStatus.CRITICAL_BLOCK);
      expect(result.requiresOverrideReason).toBe(false);
      expect(result.canPrescribe).toBe(false);
      expect(result.conflictPairs).toHaveLength(1);
      expect(result.conflictPairs[0].crossReactionBasis).toBe(
        'Thuốc Amoxicillin Vet 250mg chứa hoạt chất Amoxicillin trùng với chất gây dị ứng Amoxicillin của Mimi (Mức độ: CRITICAL)',
      );
    });

    it('should WARNING and requiresOverrideReason if there is a MEDIUM active component allergy', () => {
      const pet = {
        ...mockPet,
        allergyRecords: [
          {
            substance: 'Amoxicillin',
            severity: AllergySeverity.MEDIUM,
          },
        ],
      };
      const result = cdssService.validateMedicationForPet(pet, mockMedication);

      expect(result.cdssStatus).toBe(CDSSStatus.WARNING);
      expect(result.requiresOverrideReason).toBe(true);
      expect(result.canPrescribe).toBe(true);
      expect(result.conflictPairs).toHaveLength(1);
      expect(result.conflictPairs[0].crossReactionBasis).toBe(
        'Thuốc Amoxicillin Vet 250mg chứa hoạt chất Amoxicillin trùng với chất gây dị ứng Amoxicillin của Mimi (Mức độ: MEDIUM)',
      );
    });

    it('should WARNING but NOT requiresOverrideReason if there is a MEDIUM excipient allergy', () => {
      const pet = {
        ...mockPet,
        allergyRecords: [
          {
            substance: 'Lactose',
            severity: AllergySeverity.MEDIUM,
          },
        ],
      };
      const result = cdssService.validateMedicationForPet(pet, mockMedication);

      expect(result.cdssStatus).toBe(CDSSStatus.WARNING);
      expect(result.requiresOverrideReason).toBe(false); // Dị ứng tá dược MEDIUM không yêu cầu overrideReason
      expect(result.canPrescribe).toBe(true);
      expect(result.conflictPairs).toHaveLength(1);
      expect(result.conflictPairs[0].crossReactionBasis).toBe(
        'Thuốc Amoxicillin Vet 250mg chứa tá dược Lactose trùng với chất gây dị ứng Lactose của Mimi (Mức độ: MEDIUM)',
      );
    });

    it('should WARNING and requiresOverrideReason if there is a HIGH excipient allergy', () => {
      const pet = {
        ...mockPet,
        allergyRecords: [
          {
            substance: 'Lactose',
            severity: AllergySeverity.HIGH,
          },
        ],
      };
      const result = cdssService.validateMedicationForPet(pet, mockMedication);

      expect(result.cdssStatus).toBe(CDSSStatus.WARNING);
      expect(result.requiresOverrideReason).toBe(true); // Dị ứng tá dược HIGH vẫn yêu cầu overrideReason
      expect(result.canPrescribe).toBe(true);
      expect(result.conflictPairs).toHaveLength(1);
      expect(result.conflictPairs[0].crossReactionBasis).toBe(
        'Thuốc Amoxicillin Vet 250mg chứa tá dược Lactose trùng với chất gây dị ứng Lactose của Mimi (Mức độ: HIGH)',
      );
    });

    it('should handle cross-allergies case-insensitively', () => {
      const pet = {
        ...mockPet,
        allergyRecords: [
          {
            substance: 'amoxicillin', // lowercase
            severity: AllergySeverity.HIGH,
          },
        ],
      };
      const result = cdssService.validateMedicationForPet(pet, mockMedication);

      expect(result.cdssStatus).toBe(CDSSStatus.WARNING);
      expect(result.conflictPairs).toHaveLength(1);
      expect(result.conflictPairs[0].crossReactionBasis).toContain('Amoxicillin trùng với chất gây dị ứng amoxicillin');
    });

    it('should be SAFE if payload is empty (no active components or excipients)', () => {
      const emptyMedication = {
        name: 'Empty Med',
        activeComponents: [],
        excipients: [],
      } as any;
      const result = cdssService.validateMedicationForPet(mockPet, emptyMedication);

      expect(result.cdssStatus).toBe(CDSSStatus.SAFE);
      expect(result.canPrescribe).toBe(true);
    });
  });
});
