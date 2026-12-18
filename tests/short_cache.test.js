const { shortCache } = require('../src/services/short_cache.service');

describe('short cache', () => {
  afterEach(() => jest.useRealTimers());

  test('loads once, and again after 10 seconds or after forget()', async () => {
    jest.useFakeTimers();
    const cache = shortCache();
    const load = jest.fn(async () => 'value');
    await cache.through('a', load);
    expect(await cache.through('a', load)).toBe('value');
    expect(load).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(10001);
    await cache.through('a', load);
    expect(load).toHaveBeenCalledTimes(2);
    cache.forget('a');
    await cache.through('a', load);
    expect(load).toHaveBeenCalledTimes(3);
  });

  test('an answer from before a change is not kept, and neither is a missing one', async () => {
    const cache = shortCache();
    let answer;
    const slow = cache.through('a', () => new Promise((resolve) => { answer = resolve; }));
    cache.forget('a');
    answer('old');
    expect(await slow).toBe('old');
    expect(cache.get('a')).toBeUndefined();
    await cache.through('b', async () => null);
    expect(cache.get('b')).toBeUndefined();
  });
});
