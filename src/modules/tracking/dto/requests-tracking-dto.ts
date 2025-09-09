export class RequestsStatsDto {
  total_requests: number;
  breakdown: Record<string, Record<string, number>>;
}
