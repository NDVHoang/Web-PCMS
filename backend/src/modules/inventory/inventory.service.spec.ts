import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { InventoryService } from './inventory.service';
import { InventoryBatch } from './schemas/inventory-batch.schema';
import { Medication } from '../medications/schemas/medication.schema';
import { DispenseRecord } from './schemas/dispense-record.schema';
import { InsufficientStockException } from './exceptions/insufficient-stock.exception';

describe('InventoryService FIFO', () => {
  let service: InventoryService;
  let mockInventoryBatchModel: any;
  let mockDispenseRecordModel: any;

  const mockBatches = [
    {
      _id: 'batch1',
      medicationId: 'med123',
      batchNo: 'B1-AMOX-0501',
      quantity: 80,
      unitCost: 10,
      receivedDate: new Date('2026-05-01'),
      expireDate: new Date('2027-05-01'),
      save: jest.fn().mockImplementation(function (this: any) {
        return Promise.resolve(this);
      }),
    },
    {
      _id: 'batch2',
      medicationId: 'med123',
      batchNo: 'B2-AMOX-0515',
      quantity: 120,
      unitCost: 12,
      receivedDate: new Date('2026-05-15'),
      expireDate: new Date('2027-05-15'),
      save: jest.fn().mockImplementation(function (this: any) {
        return Promise.resolve(this);
      }),
    },
  ];

  beforeEach(async () => {
    mockInventoryBatchModel = {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnValue({
            exec: jest
              .fn()
              .mockResolvedValue(
                mockBatches.map(b => ({ ...b, save: jest.fn().mockResolvedValue(true) })),
              ),
          }),
        }),
      }),
    };

    mockDispenseRecordModel = jest.fn().mockImplementation(data => {
      return {
        ...data,
        save: jest.fn().mockResolvedValue(data),
      };
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        {
          provide: getModelToken(InventoryBatch.name),
          useValue: mockInventoryBatchModel,
        },
        {
          provide: getModelToken(Medication.name),
          useValue: {},
        },
        {
          provide: getModelToken(DispenseRecord.name),
          useValue: mockDispenseRecordModel,
        },
      ],
    }).compile();

    service = module.get<InventoryService>(InventoryService);
  });

  it('should deduct correctly using FIFO principle', async () => {
    const mockFindExec = mockInventoryBatchModel.find().sort().session().exec;
    const resolvedBatches = await mockFindExec();

    // Reset mock saves
    resolvedBatches.forEach((b: any) => {
      b.save.mockClear();
    });

    // Mock search logic to return the resolved batches
    mockInventoryBatchModel.find = jest.fn().mockReturnValue({
      sort: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(resolvedBatches),
        }),
      }),
    });

    // We want to deduct 100 units
    const result = await service.processDispenseWithSession(
      'prescription123',
      [{ medicationId: 'med123', quantity: 100 }],
      'user123',
      null,
    );

    expect(result).toBeDefined();
    expect(result.totalFinancialValueDeducted).toBe(80 * 10 + 20 * 12); // 80 * 10 + 20 * 12 = 1040

    // Batch 1 (oldest) had 80 units. It should have 0 units now and save called.
    expect(resolvedBatches[0].quantity).toBe(0);
    expect(resolvedBatches[0].save).toHaveBeenCalledTimes(1);

    // Batch 2 (newer) had 120 units. It should have 100 units now (120 - 20) and save called.
    expect(resolvedBatches[1].quantity).toBe(100);
    expect(resolvedBatches[1].save).toHaveBeenCalledTimes(1);
  });

  it('should throw InsufficientStockException if not enough stock is available', async () => {
    mockInventoryBatchModel.find = jest.fn().mockReturnValue({
      sort: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([
            { quantity: 80, expireDate: new Date('2027-05-01'), unitCost: 10, save: jest.fn() },
            { quantity: 120, expireDate: new Date('2027-05-15'), unitCost: 12, save: jest.fn() },
          ]),
        }),
      }),
    });

    await expect(
      service.processDispenseWithSession(
        'prescription123',
        [{ medicationId: 'med123', quantity: 250 }],
        'user123',
        null,
      ),
    ).rejects.toThrow(InsufficientStockException);
  });

  it('should extract quantity smaller than the oldest batch', async () => {
    const mockFindExec = mockInventoryBatchModel.find().sort().session().exec;
    const resolvedBatches = await mockFindExec();
    resolvedBatches.forEach((b: any) => b.save.mockClear());

    mockInventoryBatchModel.find = jest.fn().mockReturnValue({
      sort: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(resolvedBatches),
        }),
      }),
    });

    // Deduct 50 units (smaller than oldest batch which has 80)
    const result = await service.processDispenseWithSession(
      'prescription123',
      [{ medicationId: 'med123', quantity: 50 }],
      'user123',
      null,
    );

    expect(result.totalFinancialValueDeducted).toBe(50 * 10);
    expect(resolvedBatches[0].quantity).toBe(30); // 80 - 50 = 30
    expect(resolvedBatches[0].save).toHaveBeenCalledTimes(1);
    expect(resolvedBatches[1].quantity).toBe(120); // Unchanged
    expect(resolvedBatches[1].save).not.toHaveBeenCalled();
  });

  it('should query for valid batches that are not expired', async () => {
    mockInventoryBatchModel.find = jest.fn().mockReturnValue({
      sort: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([]),
        }),
      }),
    });

    await expect(
      service.processDispenseWithSession(
        'prescription123',
        [{ medicationId: 'med123', quantity: 10 }],
        'user123',
        null,
      ),
    ).rejects.toThrow(InsufficientStockException);

    // Verify find was called with expireDate $gt
    const findArgs = mockInventoryBatchModel.find.mock.calls[0][0];
    expect(findArgs.expireDate).toBeDefined();
    expect(findArgs.expireDate.$gt).toBeInstanceOf(Date);
  });
});
