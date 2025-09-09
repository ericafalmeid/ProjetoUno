import { Maybe } from './maybe';

class Nothing<T> extends Maybe<T> {
  map<U>(fn: (value: T) => U): Maybe<U> {
    return new Nothing<U>();
  }

  flatMap<U>(fn: (value: T) => Maybe<U>): Maybe<U> {
    return new Nothing<U>();
  }

  getOrElse(defaultValue: T): T {
    return defaultValue;
  }
}

export const nothing = <T>(): Maybe<T> => new Nothing<T>();
