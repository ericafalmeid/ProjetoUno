import { Injectable, NestMiddleware } from '@nestjs/common';
import { Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthenticatedRequest } from '../auth/interfaces/authenticated-user.interface';

@Injectable()
export class TrackingMiddleware implements NestMiddleware {
  private prisma = new PrismaClient();

  use(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    const startTime = Date.now();

    res.on('finish', async () => {
      const responseTime = Date.now() - startTime;

      await this.prisma.tracking.create({
        data: {
          endpointAccess: req.path,
          requestMethod: req.method,
          statusCode: res.statusCode,
          responseTime,
          userId: req.user?.id,
        },
      });
    });

    next();
  }
}
