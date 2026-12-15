import { IsMongoId } from 'class-validator';

export class AiAllergyCheckDto {
  @IsMongoId()
  appointmentId!: string;

  @IsMongoId()
  medicationId!: string;
}
