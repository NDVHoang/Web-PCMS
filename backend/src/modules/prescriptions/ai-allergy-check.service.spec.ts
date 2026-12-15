import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { generateText } from 'ai';
import { AiAllergyCheckService } from './ai-allergy-check.service';
import { RedisService } from '../redis/redis.service';

jest.mock('ai', () => ({ generateText: jest.fn(), Output: { json: jest.fn() } }));
jest.mock('@ai-sdk/openai-compatible', () => ({
  createOpenAICompatible: () => ({ chatModel: () => ({}) }),
}));

describe('AiAllergyCheckService', () => {
  const query = (value: unknown) => ({ select: () => ({ lean: () => ({ exec: async () => value }) }) });
  const appointments = { findOne: jest.fn() };
  const pets = { findById: jest.fn() };
  const medications = { findById: jest.fn() };
  const reserveWithExpiry = jest.fn();
  const generate = jest.mocked(generateText);
  const doctorId = '111111111111111111111111';
  const dto = { appointmentId: '222222222222222222222222', medicationId: '333333333333333333333333' };
  let service: AiAllergyCheckService;

  beforeEach(async () => {
    jest.resetAllMocks();
    appointments.findOne.mockReturnValue(query({ petId: '444444444444444444444444' }));
    pets.findById.mockReturnValue(query({ name: 'Private', allergyRecords: [{ substance: 'lạc', notes: 'Do not send' }] }));
    medications.findById.mockReturnValue(query({ activeComponents: ['đậu phộng'], excipients: ['not sent'] }));
    reserveWithExpiry.mockResolvedValue(true);
    const module = await Test.createTestingModule({ providers: [
      AiAllergyCheckService,
      { provide: getModelToken('Appointment'), useValue: appointments },
      { provide: getModelToken('Pet'), useValue: pets },
      { provide: getModelToken('Medication'), useValue: medications },
      { provide: RedisService, useValue: { reserveWithExpiry } },
      { provide: ConfigService, useValue: new ConfigService({ AI_BASE_URL: 'https://example.invalid/v1', AI_API_KEY: 'dummy', AI_MODEL: 'demo' }) },
    ] }).compile();
    service = module.get(AiAllergyCheckService);
  });

  it('does not read allergies or call AI for an unassigned appointment', async () => {
    appointments.findOne.mockReturnValue(query(null));
    await expect(service.check(doctorId, dto)).rejects.toMatchObject({ status: 404 });
    expect(appointments.findOne).toHaveBeenCalledWith({ _id: dto.appointmentId, doctorId });
    expect(pets.findById).not.toHaveBeenCalled();
    expect(generate).not.toHaveBeenCalled();
  });

  it('sends only names and returns source names for a review pair', async () => {
    generate.mockResolvedValue({ output: { status: 'REVIEW', pairs: [{ allergyIndex: 0, componentIndex: 0 }] } } as Awaited<ReturnType<typeof generateText>>);
    await expect(service.check(doctorId, dto)).resolves.toEqual({
      status: 'REVIEW', pairs: [{ allergy: 'lạc', activeComponent: 'đậu phộng' }],
    });
    expect(generate.mock.calls[0][0].prompt).toBe(
      JSON.stringify({ allergies: ['lạc'], activeComponents: ['đậu phộng'] }),
    );
  });

  it('reports insufficient data without calling AI for an empty list', async () => {
    medications.findById.mockReturnValue(query({ activeComponents: [] }));
    await expect(service.check(doctorId, dto)).resolves.toEqual({ status: 'INSUFFICIENT_DATA', pairs: [] });
    expect(generate).not.toHaveBeenCalled();
  });

  it('rejects model pairs that do not reference source data', async () => {
    generate.mockResolvedValue({ output: { status: 'REVIEW', pairs: [{ allergyIndex: 1, componentIndex: 0 }] } } as Awaited<ReturnType<typeof generateText>>);
    await expect(service.check(doctorId, dto)).rejects.toMatchObject({ status: 503 });
  });

  it('does not turn provider failure into a no-match result', async () => {
    generate.mockRejectedValue(new Error('Provider details'));
    await expect(service.check(doctorId, dto)).rejects.toMatchObject({ status: 503 });
  });

  it('does not call AI during the per-doctor cooldown', async () => {
    reserveWithExpiry.mockResolvedValue(false);
    await expect(service.check(doctorId, dto)).rejects.toMatchObject({ status: 429 });
    expect(generate).not.toHaveBeenCalled();
  });
});
