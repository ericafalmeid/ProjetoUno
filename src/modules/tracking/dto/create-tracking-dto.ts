export interface CreateTrackingDto {
  endpointAccess: string;
  requestMethod: string;
  statusCode: number;
  responseTime: number;
  userId?: string | null;
}
