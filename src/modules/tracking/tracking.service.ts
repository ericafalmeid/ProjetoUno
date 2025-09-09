import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateTrackingDto } from './dto/create-tracking-dto';
import { RequestsStatsDto } from './dto/requests-tracking-dto';
import { ResponseTimesStatsDto } from './dto/response-tracking-time.dto';
import { StatusCodesStatsDto } from './dto/status-codes-tracking-dto';
import { PopularEndpointDto } from './dto/popular-endpoint-tracking';

type Agg = { sum: number; count: number; min: number; max: number };

@Injectable()
export class TrackingService {
  constructor(private readonly prisma: PrismaService) {}

  async createLog(data: CreateTrackingDto): Promise<void> {
    await this.prisma.tracking.create({ data });
  }

  async getRequestsStats(): Promise<RequestsStatsDto> {
    const logs = await this.prisma.tracking.findMany();

    const breakdown = logs.reduce(
      (acc, log) => {
        if (!acc[log.endpointAccess]) acc[log.endpointAccess] = {};
        if (!acc[log.endpointAccess][log.requestMethod])
          acc[log.endpointAccess][log.requestMethod] = 0;
        acc[log.endpointAccess][log.requestMethod]++;
        return acc;
      },
      {} as Record<string, Record<string, number>>,
    );

    const total_requests = logs.length;
    return { total_requests, breakdown };
  }

  async getResponseTimesStats(): Promise<ResponseTimesStatsDto> {
    const logs = await this.prisma.tracking.findMany();

    const stats = logs.reduce(
      (acc, log) => {
        if (!acc[log.endpointAccess]) {
          acc[log.endpointAccess] = {
            sum: 0,
            count: 0,
            min: log.responseTime,
            max: log.responseTime,
          };
        }
        const a = acc[log.endpointAccess];
        a.sum += log.responseTime;
        a.count += 1;
        a.min = Math.min(a.min, log.responseTime);
        a.max = Math.max(a.max, log.responseTime);
        return acc;
      },
      {} as Record<string, Agg>,
    );

    const result: ResponseTimesStatsDto = {};
    for (const [endpoint, data] of Object.entries(stats) as [string, Agg][]) {
      result[endpoint] = {
        avg: Math.round(data.sum / data.count),
        min: data.min,
        max: data.max,
      };
    }
    return result;
  }

  async getStatusCodesStats(): Promise<StatusCodesStatsDto> {
    const logs = await this.prisma.tracking.findMany();

    return logs.reduce(
      (acc, log) => {
        const code = String(log.statusCode);
        acc[code] = (acc[code] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  async getPopularEndpoints(): Promise<PopularEndpointDto> {
    const logs = await this.prisma.tracking.findMany();

    const countByEndpoint = logs.reduce(
      (acc, log) => {
        acc[log.endpointAccess] = (acc[log.endpointAccess] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    let most_popular = '';
    let request_count = 0;

    for (const [endpoint, count] of Object.entries(countByEndpoint) as [
      string,
      number,
    ][]) {
      if (count > request_count) {
        most_popular = endpoint;
        request_count = count;
      }
    }

    return { most_popular, request_count };
  }
}
