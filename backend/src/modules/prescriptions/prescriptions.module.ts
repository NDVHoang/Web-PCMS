import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PrescriptionsService } from './prescriptions.service';
import { PrescriptionsController } from './prescriptions.controller';
import { CdssService } from './cdss.service';
import { AiAllergyCheckService } from './ai-allergy-check.service';
import { RedisModule } from '../redis/redis.module';
import { Prescription, PrescriptionSchema } from './schemas/prescription.schema';
import { PetsModule } from '../pets/pets.module';
import { MedicationsModule } from '../medications/medications.module';
import { Pet, PetSchema } from '../pets/schemas/pet.schema';
import { Medication, MedicationSchema } from '../medications/schemas/medication.schema';
import { InventoryModule } from '../inventory/inventory.module';
import {
  MedicalRecord,
  MedicalRecordSchema,
} from '../medical-records/schemas/medical-record.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Prescription.name, schema: PrescriptionSchema },
      { name: Pet.name, schema: PetSchema },
      { name: Medication.name, schema: MedicationSchema },
      { name: MedicalRecord.name, schema: MedicalRecordSchema },
      {
        name: 'Appointment',
        schema: require('../appointments/schemas/appointment.schema').AppointmentSchema,
      },
    ]),
    PetsModule,
    MedicationsModule,
    InventoryModule,
    RedisModule,
  ],
  controllers: [PrescriptionsController],
  providers: [PrescriptionsService, CdssService, AiAllergyCheckService],
  exports: [PrescriptionsService, CdssService],
})
export class PrescriptionsModule {}
