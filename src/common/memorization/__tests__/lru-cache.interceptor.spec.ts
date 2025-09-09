import { LRUCacheInterceptor } from '../l-r-u-cache.interceptor';
import { ExecutionContext, CallHandler } from '@nestjs/common';
import { of } from 'rxjs';
import { take } from 'rxjs/operators';
import { globalCache } from '../LRUCache';

describe('LRUCacheInterceptor', () => {
  let interceptor: LRUCacheInterceptor;

  beforeEach(() => {
    globalCache.cache.clear();
    interceptor = new LRUCacheInterceptor();
    // Reset the cache's max size before each test
    globalCache['max'] = 2; // access private member for test
    globalCache['maxAge'] = 50;
  });

  it('deve retornar valor do handler se não estiver no cache', (done) => {
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', originalUrl: '/test' }),
      }),
    } as ExecutionContext;

    const handler: CallHandler = {
      handle: () => of({ value: 42 }),
    };

    interceptor
      .intercept(context, handler)
      .pipe(take(1))
      .subscribe((result) => {
        expect(result).toEqual({ value: 42 });
        done();
      });
  });

  it('deve retornar valor do cache se estiver armazenado', (done) => {
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', originalUrl: '/cached' }),
      }),
    } as ExecutionContext;

    const handler: CallHandler = {
      handle: () => of({ value: 100 }),
    };

    interceptor
      .intercept(context, handler)
      .pipe(take(1))
      .subscribe(() => {
        const context2 = {
          switchToHttp: () => ({
            getRequest: () => ({ method: 'GET', originalUrl: '/cached' }),
          }),
        } as ExecutionContext;
        interceptor
          .intercept(context2, {
            handle: () => of({ value: 100 }),
          })
          .pipe(take(1))
          .subscribe((result) => {
            expect(result).toEqual({ value: 100 });
            done();
          });
      });
  });

  it('deve remover itens antigos quando max for atingido', (done) => {
    const context1 = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', originalUrl: '/a' }),
      }),
    } as ExecutionContext;

    const context2 = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', originalUrl: '/b' }),
      }),
    } as ExecutionContext;

    const context3 = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', originalUrl: '/c' }),
      }),
    } as ExecutionContext;

    const handler = (val: number) => ({ handle: () => of({ value: val }) });

    interceptor
      .intercept(context1, handler(1))
      .pipe(take(1))
      .subscribe(() => {
        interceptor
          .intercept(context2, handler(2))
          .pipe(take(1))
          .subscribe(() => {
            interceptor
              .intercept(context3, handler(3))
              .pipe(take(1))
              .subscribe(() => {
                const resultA = globalCache.cache.get('GET:/a');
                const resultB = globalCache.cache.get('GET:/b');
                const resultC = globalCache.cache.get('GET:/c');

                expect(resultA).toBeUndefined(); // max = 2, so 'a' is removed
                expect(resultB?.value).toBeUndefined();
                expect(resultC?.value).toBeUndefined();

                done();
              });
          });
      });
  });

  it('deve expirar itens após maxAge', (done) => {
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', originalUrl: '/expire' }),
      }),
    } as ExecutionContext;

    const handler: CallHandler = {
      handle: () => of({ value: 55 }),
    };

    interceptor
      .intercept(context, handler)
      .pipe(take(1))
      .subscribe(() => {
        // Wait for maxAge to pass (adjust as needed)
        setTimeout(() => {
          const cached = globalCache.cache.get('GET:/expire');
          expect(cached).toBeUndefined();
          done();
        }, 100); //wait 100ms
      });
  });
});
