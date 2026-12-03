/**
 * Tiny app-wide signal for "post lists are stale". SWR's global mutate(filter) skips
 * useSWRInfinite keys, so feeds subscribe here instead.
 */
const listeners = new Set<() => void>();
export const onFeedsStale = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const refreshFeeds = () => listeners.forEach((fn) => fn());
