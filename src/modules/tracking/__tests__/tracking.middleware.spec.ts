import { EventEmitter } from 'events';

const createMock = jest.fn().mockResolvedValue(undefined);

jest.mock('@prisma/client', () => {
  return {
    PrismaClient: jest.fn().mockImplementation(() => ({
      tracking: { create: createMock },
    })),
  };
});

import { TrackingMiddleware } from '../tracking.middleware';

describe('TrackingMiddleware (baseado no código atual)', () => {
  let middleware: TrackingMiddleware;
  const originalNow = Date.now;

  const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

  beforeEach(() => {
    jest.clearAllMocks();
    middleware = new TrackingMiddleware();
    let first = true;
    Date.now = jest.fn(() => (first ? ((first = false), 1000) : 1105));
  });

  afterEach(() => {
    Date.now = originalNow;
  });

  const makeRes = (statusCode = 200) => {
    const res: any = new EventEmitter();
    res.statusCode = statusCode;
    return res;
  };

  it('registra log com userId definido', async () => {
    const req: any = { path: '/api/user', method: 'POST', user: { id: 'u1' } };
    const res = makeRes(201);
    const next = jest.fn();

    middleware.use(req, res, next);
    expect(next).toHaveBeenCalled();

    res.emit('finish');
    await flush();

    expect(createMock).toHaveBeenCalledWith({
      data: {
        endpointAccess: '/api/user',
        requestMethod: 'POST',
        statusCode: 201,
        responseTime: 105,
        userId: 'u1',
      },
    });
  });

  it('registra log com userId indefinido quando não há user', async () => {
    const req: any = { path: '/health', method: 'GET' }; // sem user
    const res = makeRes(200);
    const next = jest.fn();

    middleware.use(req, res, next);
    res.emit('finish');
    await flush();

    expect(createMock).toHaveBeenCalledWith({
      data: {
        endpointAccess: '/health',
        requestMethod: 'GET',
        statusCode: 200,
        responseTime: 105,
        userId: undefined,
      },
    });
  });
});
