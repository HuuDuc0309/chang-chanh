import { useCallback, useEffect, useState } from 'react';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function req<T = any>(method: string, url: string, body?: any): Promise<T> {
  let res: Response;
  try {
    res = await fetch('/api' + url, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : undefined,
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Không kết nối được, bạn kiểm tra mạng nhé.', 0);
  }
  if (res.status === 401 && !url.startsWith('/auth/login')) window.dispatchEvent(new Event('cam-unauth'));
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const msg = Array.isArray(data?.message) ? data.message.join(', ') : data?.message || 'Có lỗi xảy ra, bạn thử lại nhé.';
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

export const api = {
  get: <T = any>(u: string) => req<T>('GET', u),
  post: <T = any>(u: string, b?: any) => req<T>('POST', u, b ?? {}),
  put: <T = any>(u: string, b?: any) => req<T>('PUT', u, b ?? {}),
  patch: <T = any>(u: string, b?: any) => req<T>('PATCH', u, b ?? {}),
  del: <T = any>(u: string) => req<T>('DELETE', u),
  upload: <T = any>(u: string, fd: FormData) => req<T>('POST', u, fd),
};

/** Tải dữ liệu, tự tải lại khi có sự kiện cam-refresh. */
export function useApi<T>(path: string | null, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!path) return;
    try {
      const d = await api.get<T>(path);
      setData(d);
      setError('');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    setLoading(true);
    load();
    // eslint-disable-next-line
  }, [load, ...deps]);

  useEffect(() => {
    const h = () => load();
    window.addEventListener('cam-refresh', h);
    return () => window.removeEventListener('cam-refresh', h);
  }, [load]);

  return { data, error, loading, reload: load, setData };
}

export const refreshAll = () => window.dispatchEvent(new Event('cam-refresh'));

export const photoUrl = (key: string) => '/api/files/' + key;
