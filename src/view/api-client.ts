/** Error de la API: `status` HTTP (0 si no hubo respuesta) y mensaje apto para mostrar. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiClientOptions {
  fetch?: typeof fetch;
  /** Se llama ante un 401 (sesión ausente o caducada). */
  onNoAutenticado?: () => void;
  /** Se llama ante un 403 (rol sin permiso). */
  onProhibido?: () => void;
}

/** Cliente común de `/api`: mismo origen, cookie `sesion` (HttpOnly) y errores tipados. */
export function createApiClient(opts: ApiClientOptions = {}) {
  const doFetch = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));

  async function request<T>(method: string, path: string, body?: unknown, fichero?: Blob): Promise<T> {
    const headers: Record<string, string> = {};
    const init: RequestInit = { method, credentials: 'same-origin', headers };
    if (fichero) {
      headers['content-type'] = fichero.type;
      init.body = fichero;
    } else if (body !== undefined) {
      headers['content-type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    let res: Response;
    try {
      res = await doFetch(`/api${path}`, init);
    } catch {
      throw new ApiError(0, 'No se ha podido conectar con el servidor');
    }
    if (res.ok) {
      if (res.status === 204) return undefined as T;
      return (await res.json()) as T;
    }
    let mensaje = 'Error inesperado';
    try {
      const data = (await res.json()) as { error?: unknown };
      if (typeof data.error === 'string') mensaje = data.error;
    } catch {
      /* cuerpo no JSON: se deja el mensaje genérico */
    }
    if (res.status === 401) opts.onNoAutenticado?.();
    else if (res.status === 403) opts.onProhibido?.();
    throw new ApiError(res.status, mensaje);
  }

  return {
    get: <T = unknown>(path: string) => request<T>('GET', path),
    post: <T = unknown>(path: string, body?: unknown) => request<T>('POST', path, body),
    put: <T = unknown>(path: string, body?: unknown) => request<T>('PUT', path, body),
    patch: <T = unknown>(path: string, body?: unknown) => request<T>('PATCH', path, body),
    delete: <T = unknown>(path: string) => request<T>('DELETE', path),
    /** Sube un fichero como cuerpo crudo (PUT) con su content-type. */
    upload: <T = { url: string }>(path: string, fichero: Blob) => request<T>('PUT', path, undefined, fichero),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
