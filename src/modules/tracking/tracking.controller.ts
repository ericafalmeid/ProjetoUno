import { Controller, Get, UseGuards } from '@nestjs/common';
import { TrackingService } from './tracking.service';
import { RequestsStatsDto } from './dto/requests-tracking-dto';
import { ResponseTimesStatsDto } from './dto/response-tracking-time.dto';
import { StatusCodesStatsDto } from './dto/status-codes-tracking-dto';
import { PopularEndpointDto } from './dto/popular-endpoint-tracking';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('stats')
export class TrackingController {
  constructor(private readonly trackingService: TrackingService) {}

  @UseGuards(JwtAuthGuard)
  @Get('requests')
  async getRequestsStats(): Promise<RequestsStatsDto> {
    return this.trackingService.getRequestsStats();
  }

  @UseGuards(JwtAuthGuard)
  @Get('response-times')
  async getResponseTimesStats(): Promise<ResponseTimesStatsDto> {
    return this.trackingService.getResponseTimesStats();
  }

  @UseGuards(JwtAuthGuard)
  @Get('status-codes')
  async getStatusCodesStats(): Promise<StatusCodesStatsDto> {
    return this.trackingService.getStatusCodesStats();
  }

  @UseGuards(JwtAuthGuard)
  @Get('popular-endpoints')
  async getPopularEndpoints(): Promise<PopularEndpointDto> {
    return this.trackingService.getPopularEndpoints();
  }
}
