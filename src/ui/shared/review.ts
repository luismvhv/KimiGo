/**
 * Paso ya respondido que se vuelve a mirar en solo lectura (KG-10). Los ejercicios lo leen para
 * pintar la respuesta enviada, bloquear los controles y no reproducir audio automáticamente.
 */
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';

export interface Reviewed {
  correct: boolean;
  /** lo que respondió: índice de opción, texto, fichas… */
  given?: unknown;
  detail?: unknown;
}

export const ReviewCtx = createContext<Reviewed | undefined>(undefined);
export const useReview = (): Reviewed | undefined => useContext(ReviewCtx);
