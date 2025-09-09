export class Wrapper<T> {
  private readonly _value: T;

  constructor(value: T) {
    this._value = value;
  }

  public map<U>(fn: (value: T) => U): Wrapper<U> {
    return new Wrapper(fn(this._value));
  }

  public getValue(): T {
    return this._value;
  }
}
