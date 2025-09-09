import { Maybe } from './maybe';

class Just<T> extends Maybe<T> {
  constructor(private readonly value: T) {
    super();
  }

  map<U>(fn: (value: T) => U): Maybe<U> {
    return new Just(fn(this.value));
  }

  flatMap<U>(fn: (value: T) => Maybe<U>): Maybe<U> {
    return fn(this.value);
  }

  getOrElse(defaultValue: T): T {
    return this.value;
  }
}

export const just = <T>(value: T): Maybe<T> => new Just(value);
