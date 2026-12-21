export function readSession(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeSession(key: string, value: string | null): void {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    // Stockage de session indisponible : état oublié au rechargement.
  }
}

type Persistence<S> = {
  key: string;
  subscribe(listener: (state: S, previous: S) => void): () => void;
  serialize(state: S): string | null;
  immediate(state: S, previous: S): boolean;
  delay: number;
};

export function startSessionPersistence<S>(options: Persistence<S>): () => void {
  let latest: S | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = () => {
    clearTimeout(timer);
    timer = undefined;
    if (latest !== null) writeSession(options.key, options.serialize(latest));
    latest = null;
  };

  const unsubscribe = options.subscribe((state, previous) => {
    if (state === previous) return;
    latest = state;
    if (options.immediate(state, previous)) {
      flush();
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(flush, options.delay);
  });
  window.addEventListener('pagehide', flush);

  return () => {
    unsubscribe();
    window.removeEventListener('pagehide', flush);
    clearTimeout(timer);
    latest = null;
  };
}
