import { TrackingModule } from '../tracking.module';
import { TrackingMiddleware } from '../tracking.middleware';

describe('TrackingModule', () => {
  it('configure applies TrackingMiddleware to all routes', () => {
    const forRoutes = jest.fn();
    const apply = jest.fn().mockReturnValue({ forRoutes });
    const consumer: any = { apply };

    const mod = new TrackingModule();
    mod.configure(consumer);

    expect(apply).toHaveBeenCalledWith(TrackingMiddleware);
    expect(forRoutes).toHaveBeenCalledWith('*');
  });
});
