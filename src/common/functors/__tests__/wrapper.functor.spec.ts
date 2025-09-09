import { Wrapper } from '../wrapper.functor';

describe('Wrapper Functor', () => {
  it('must create a wrapper and store the value', () => {
    const wrapper = new Wrapper('Maria Joaquina');
    expect(wrapper.getValue()).toBe('Maria Joaquina');
  });

  it('should apply a function with the map and return a new wrapper', () => {
    const initialWrapper = new Wrapper(10);
    const resultWrapper = initialWrapper.map((value) => value * 2);
    expect(initialWrapper.getValue()).toBe(10);
    expect(resultWrapper.getValue()).toBe(20);
  });
});
