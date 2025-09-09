import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  RequestMethod,
} from '@nestjs/common';
import { Observable, of, tap } from 'rxjs';
import { globalCache } from './LRUCache';

@Injectable()
export class LRUCacheInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const isGetRequest = request.method === RequestMethod.GET;

    if (!isGetRequest) {
      return next.handle();
    }

    const key = `${request.method}:${request.originalUrl}`;

    const cached = globalCache.get(key);
    if (cached) return of(cached);

    return next.handle().pipe(
      tap((response) => {
        globalCache.set(key, response);
      }),
    );
  }
}
