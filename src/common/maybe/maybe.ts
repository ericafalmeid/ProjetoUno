export abstract class Maybe<T> {
  abstract map<U>(fn: (value: T) => U): Maybe<U>;

  abstract flatMap<U>(fn: (value: T) => Maybe<U>): Maybe<U>;

  abstract getOrElse(defaultValue: T): T;
}
