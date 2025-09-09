import { Test, TestingModule } from '@nestjs/testing';
import { TrackingController } from '../tracking.controller';
import { TrackingService } from '../tracking.service';

describe('TrackingController', () => {
  let controller: TrackingController;
  let service: jest.Mocked<TrackingService>;

  beforeEach(async () => {
    service = {
      createLog: jest.fn(),
      getRequestsStats: jest.fn().mockResolvedValue({
        total_requests: 3,
        breakdown: { '/a': { GET: 3 } },
      }),
      getResponseTimesStats: jest
        .fn()
        .mockResolvedValue({ '/a': { avg: 10, min: 5, max: 20 } }),
      getStatusCodesStats: jest.fn().mockResolvedValue({ '200': 2, '500': 1 }),
      getPopularEndpoints: jest
        .fn()
        .mockResolvedValue({ most_popular: '/a', request_count: 3 }),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [TrackingController],
      providers: [{ provide: TrackingService, useValue: service }],
    }).compile();

    controller = module.get<TrackingController>(TrackingController);
  });

  it('GET /stats/requests', async () => {
    const res = await controller.getRequestsStats();
    expect(res).toEqual({ total_requests: 3, breakdown: { '/a': { GET: 3 } } });
    expect(service.getRequestsStats).toHaveBeenCalled();
  });

  it('GET /stats/response-times', async () => {
    const res = await controller.getResponseTimesStats();
    expect(res).toEqual({ '/a': { avg: 10, min: 5, max: 20 } });
    expect(service.getResponseTimesStats).toHaveBeenCalled();
  });

  it('GET /stats/status-codes', async () => {
    const res = await controller.getStatusCodesStats();
    expect(res).toEqual({ '200': 2, '500': 1 });
    expect(service.getStatusCodesStats).toHaveBeenCalled();
  });

  it('GET /stats/popular-endpoints', async () => {
    const res = await controller.getPopularEndpoints();
    expect(res).toEqual({ most_popular: '/a', request_count: 3 });
    expect(service.getPopularEndpoints).toHaveBeenCalled();
  });
});
