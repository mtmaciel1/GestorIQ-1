import { useEffect, useState } from 'react';

const sessionKey = 'gestoriq.session';
const origin = (import.meta.env.VITE_API_ORIGIN || '').replace(/\/$/, '');

export const readSession = () => sessionStorage.getItem(sessionKey);
export function setSession(token) {
  if (token) sessionStorage.setItem(sessionKey, token);
  else sessionStorage.removeItem(sessionKey);
}

export function url(path, params) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== '' && value != null));
  return query.size ? `${path}?${query}` : path;
}

export async function api(path, { body, method = 'GET', signal, requestKey } = {}) {
  const token = readSession();
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (requestKey) headers['Idempotency-Key'] = requestKey;
  let response;
  try {
    response = await fetch(origin + '/api' + path, {
      method, headers, signal, body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Não foi possível conectar. Verifique sua conexão e tente novamente.');
  }

  if (response.status === 401 && token && path !== '/auth/login' && token === readSession()) {
    setSession(null);
    window.dispatchEvent(new Event('gestoriq:expired'));
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw Object.assign(new Error(data?.error || 'Serviço indisponível. Tente novamente.'), { status: response.status });
  }
  if (data === null) throw new Error('A API retornou uma resposta inválida.');
  return data;
}

export function useResource(path, revision = 0) {
  const [state, setState] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api(path, { signal: controller.signal }).then(
      (data) => setState({ path, revision, attempt, data }),
      (error) => {
        if (!controller.signal.aborted) setState({ path, revision, attempt, error });
      },
    );
    return () => controller.abort();
  }, [path, revision, attempt]);

  const current = path && state?.path === path && state.revision === revision && state.attempt === attempt;
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : undefined,
    loading: Boolean(path && !current),
    retry: () => setAttempt((value) => value + 1),
  };
}

export function useDebounced(value) {
  const [query, setQuery] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(value), 250);
    return () => window.clearTimeout(timer);
  }, [value]);
  return query;
}
