import { HttpErrorResponse } from '@angular/common/http';

/** Turns an HTTP error into a message for the player (the backend sends { error: "…" }). */
export function apiErrorMessage(err: unknown, fallback = 'Une erreur est survenue, réessayez.'): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Serveur injoignable. Vérifiez que le backend est lancé.';
    const message = (err.error as { error?: unknown } | null)?.error;
    if (typeof message === 'string' && message) return message.charAt(0).toUpperCase() + message.slice(1) + '.';
  }
  return fallback;
}
