/** Structured error response from the backend `CommandBusAdapter`. */
export interface BusError {
  code: string;
  message: string;
  field?: string;
  data?: Record<string, unknown>;
}

/** Wrapper response shape returned by command endpoints. */
export interface CommandBusResponse<T = unknown> {
  success: boolean;
  data?: T;
  errors?: BusError[];
}

/** HTTP error response with a structured body carrying `errors`. */
export interface HttpBusErrorResponse {
  status: number;
  error: {
    success: false;
    errors: BusError[];
  };
}

/** Narrows an unknown error into an `HttpBusErrorResponse` if it matches the shape. */
export function isHttpBusErrorResponse(err: unknown): err is HttpBusErrorResponse {
  return (
    !!err &&
    typeof err === 'object' &&
    'status' in (err as object) &&
    'error' in (err as object) &&
    !!(err as HttpBusErrorResponse).error?.errors
  );
}

/** Extracts a user-facing error message from any thrown error. */
export function defaultError(err: unknown, fallback = 'Error inesperado'): string {
  if (isHttpBusErrorResponse(err)) {
    return err.error.errors.map((e) => e.message).join('\n');
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

/**
 * True for `HttpErrorResponse`s with `status === 0` — backend unreachable,
 * CORS preflight failed, DNS error, etc. `ApiClient` already shows a
 * dedicated "Sin conexión con el servidor" modal for these, so callers
 * should suppress their own follow-up alert to avoid stacked modals.
 */
export function isNetworkError(err: unknown): boolean {
  return !!err && typeof err === 'object' && (err as { status?: number }).status === 0;
}

/** Helper to invoke a command and map its success/failure to a consistent shape. */
export async function commandHandler<T>(
  run: () => Promise<T>,
): Promise<CommandBusResponse<T>> {
  try {
    const data = await run();
    return { success: true, data };
  } catch (err) {
    const message = defaultError(err);
    return {
      success: false,
      errors: [{ code: 'UNKNOWN', message }],
    };
  }
}
