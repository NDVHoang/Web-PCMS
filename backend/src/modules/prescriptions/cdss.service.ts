import { Injectable } from '@nestjs/common';
import { Pet, AllergySeverity } from '../pets/schemas/pet.schema';
import { Medication } from '../medications/schemas/medication.schema';
import { CDSSStatus, CDSSConflictPair } from './schemas/prescription.schema';

export interface CDSSValidateResult {
  medicationId: string;
  medicationName: string;
  cdssStatus: CDSSStatus;
  conflictPairs: CDSSConflictPair[];
  message: string;
  requiresOverrideReason: boolean;
  canPrescribe: boolean;
}

@Injectable()
export class CdssService {
  validateMedicationForPet(pet: Pet, medication: Medication): CDSSValidateResult {
    const conflictPairs: CDSSConflictPair[] = [];
    let status = CDSSStatus.SAFE;
    let message = 'An toàn, không phát hiện tương tác dị ứng.';

    // Check active components
    for (const component of medication.activeComponents) {
      const allergy = pet.allergyRecords.find(
        (a: any) => a.substance.toLowerCase() === component.toLowerCase(),
      );

      if (allergy) {
        const score = this.calculateSeverityScore(allergy.severity);
        conflictPairs.push({
          ingredient: component,
          allergen: allergy.substance,
          severity: allergy.severity,
          cdssScore: score,
          crossReactionBasis: `Thuốc ${medication.name} chứa hoạt chất ${component} trùng với chất gây dị ứng ${allergy.substance} của ${pet.name} (Mức độ: ${allergy.severity})`,
        });

        if (allergy.severity === AllergySeverity.CRITICAL) {
          status = CDSSStatus.CRITICAL_BLOCK;
        } else if (status !== CDSSStatus.CRITICAL_BLOCK) {
          status = CDSSStatus.WARNING;
        }
      }
    }

    // Check excipients
    for (const excipient of medication.excipients) {
      const allergy = pet.allergyRecords.find(
        (a: any) => a.substance.toLowerCase() === excipient.toLowerCase(),
      );

      if (allergy) {
        const score = this.calculateSeverityScore(allergy.severity);
        conflictPairs.push({
          ingredient: excipient,
          allergen: allergy.substance,
          severity: allergy.severity,
          cdssScore: score,
          crossReactionBasis: `Thuốc ${medication.name} chứa tá dược ${excipient} trùng với chất gây dị ứng ${allergy.substance} của ${pet.name} (Mức độ: ${allergy.severity})`,
        });

        if (allergy.severity === AllergySeverity.CRITICAL) {
          status = CDSSStatus.CRITICAL_BLOCK;
        } else if (status !== CDSSStatus.CRITICAL_BLOCK) {
          status = CDSSStatus.WARNING;
        }
      }
    }

    if (status === CDSSStatus.CRITICAL_BLOCK) {
      message = 'CẢNH BÁO NGUY HIỂM: Phát hiện dị ứng mức độ CRITICAL. HỆ THỐNG ĐÃ CHẶN.';
    } else if (status === CDSSStatus.WARNING) {
      message =
        'CẢNH BÁO: Phát hiện dị ứng. Bác sĩ cần ghi rõ lý do (overrideReason) nếu muốn kê đơn.';
    }

    const requiresOverrideReason =
      conflictPairs.some(cp => {
        const isExcipient = cp.crossReactionBasis?.includes('tá dược');
        if (isExcipient) {
          return cp.severity === AllergySeverity.HIGH || cp.severity === AllergySeverity.CRITICAL;
        }
        return true;
      }) && status === CDSSStatus.WARNING;

    return {
      medicationId: (medication as any)._id,
      medicationName: medication.name,
      cdssStatus: status,
      conflictPairs,
      message,
      requiresOverrideReason,
      canPrescribe: status !== CDSSStatus.CRITICAL_BLOCK,
    };
  }

  private calculateSeverityScore(severity: AllergySeverity): number {
    switch (severity) {
      case AllergySeverity.CRITICAL:
        return 100;
      case AllergySeverity.HIGH:
        return 75;
      case AllergySeverity.MEDIUM:
        return 50;
      case AllergySeverity.LOW:
        return 25;
      default:
        return 0;
    }
  }
}
