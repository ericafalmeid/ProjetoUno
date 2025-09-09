import { TrackingService } from '../tracking.service';
import { CreateTrackingDto } from '../dto/create-tracking-dto';

describe('TrackingService', () => {
  let service: TrackingService;

  const prismaMock = {
    tracking: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new TrackingService(prismaMock as any);
  });

  it('createLog should persist in prisma', async () => {
    const data: CreateTrackingDto = {
      endpointAccess: '/api/user',
      requestMethod: 'GET',
      statusCode: 200,
      responseTime: 123,
      userId: 'u1',
    };
    prismaMock.tracking.create.mockResolvedValueOnce(undefined);

    await service.createLog(data);

    expect(prismaMock.tracking.create).toHaveBeenCalledWith({ data });
  });

  it('createLog must propagate prism error', async () => {
    prismaMock.tracking.create.mockRejectedValueOnce(new Error('db down'));
    await expect(
      service.createLog({
        endpointAccess: '/a',
        requestMethod: 'GET',
        statusCode: 200,
        responseTime: 1,
        userId: null,
      }),
    ).rejects.toThrow('db down');
  });

  it('getRequestsStats aggregate total and breakdown', async () => {
    prismaMock.tracking.findMany.mockResolvedValueOnce([
      { endpointAccess: '/a', requestMethod: 'GET' },
      { endpointAccess: '/a', requestMethod: 'GET' },
      { endpointAccess: '/a', requestMethod: 'POST' },
      { endpointAccess: '/b', requestMethod: 'DELETE' },
    ]);
    const res = await service.getRequestsStats();
    expect(res.total_requests).toBe(4);
    expect(res.breakdown).toEqual({
      '/a': { GET: 2, POST: 1 },
      '/b': { DELETE: 1 },
    });
  });

  it('getRequestsStats with emptiness', async () => {
    prismaMock.tracking.findMany.mockResolvedValueOnce([]);
    const res = await service.getRequestsStats();
    expect(res.total_requests).toBe(0);
    expect(res.breakdown).toEqual({});
  });

  it('getResponseTimesStats calc avg/min/max', async () => {
    prismaMock.tracking.findMany.mockResolvedValueOnce([
      { endpointAccess: '/a', responseTime: 10 },
      { endpointAccess: '/a', responseTime: 30 },
      { endpointAccess: '/b', responseTime: 5 },
    ]);
    const res = await service.getResponseTimesStats();
    expect(res['/a']).toEqual({ avg: 20, min: 10, max: 30 });
    expect(res['/b']).toEqual({ avg: 5, min: 5, max: 5 });
  });

  it('getResponseTimesStats with emptiness', async () => {
    prismaMock.tracking.findMany.mockResolvedValueOnce([]);
    const res = await service.getResponseTimesStats();
    expect(res).toEqual({});
  });

  it('getStatusCodesStats account codes', async () => {
    prismaMock.tracking.findMany.mockResolvedValueOnce([
      { statusCode: 200 },
      { statusCode: 201 },
      { statusCode: 200 },
      { statusCode: 404 },
    ]);
    const res = await service.getStatusCodesStats();
    expect(res).toEqual({ '200': 2, '201': 1, '404': 1 });
  });

  it('getStatusCodesStats with emptiness', async () => {
    prismaMock.tracking.findMany.mockResolvedValueOnce([]);
    const res = await service.getStatusCodesStats();
    expect(res).toEqual({});
  });

  it('getPopularEndpoints returns most accessed', async () => {
    prismaMock.tracking.findMany.mockResolvedValueOnce([
      { endpointAccess: '/a' },
      { endpointAccess: '/a' },
      { endpointAccess: '/b' },
    ]);
    const res = await service.getPopularEndpoints();
    expect(res).toEqual({ most_popular: '/a', request_count: 2 });
  });

  it('getPopularEndpoints with a tie, the first visa remains', async () => {
    prismaMock.tracking.findMany.mockResolvedValueOnce([
      { endpointAccess: '/a' },
      { endpointAccess: '/b' },
    ]);
    const res = await service.getPopularEndpoints();
    expect(res).toEqual({ most_popular: '/a', request_count: 1 });
  });

  it('getPopularEndpoints with emptiness', async () => {
    prismaMock.tracking.findMany.mockResolvedValueOnce([]);
    const res = await service.getPopularEndpoints();
    expect(res).toEqual({ most_popular: '', request_count: 0 });
  });
});
