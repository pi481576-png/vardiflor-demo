import { useEffect, useState } from 'react';

// Refresh when a mutation succeeds, when returning to the tab, and periodically.
// Preserve last good data while refetching so product grids and orders do not flash.
export function useFetch(load, key) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  useEffect(() => {
    let alive = true;
    let generation = 0;
    const reload = () => {
      const call = ++generation;
      setState(s => ({ ...s, loading: !s.data, error: s.data ? null : s.error }));
      Promise.resolve().then(load).then(
        data => { if (alive && call === generation) setState({ data, error: null, loading: false }); },
        error => { if (alive && call === generation) setState(s => ({ data: s.data, error, loading: false })); },
      );
    };
    const onFocus = () => reload();
    const onVisible = () => { if (document.visibilityState === 'visible') reload(); };
    const onMutation = () => reload();
    reload();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('vardiflor:data-changed', onMutation);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') reload();
    }, 30000);
    return () => {
      alive = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('vardiflor:data-changed', onMutation);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}
