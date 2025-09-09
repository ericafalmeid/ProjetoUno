export class ResponseTimesStatsDto {
  [endpoint: string]: { avg: number; min: number; max: number };
}
