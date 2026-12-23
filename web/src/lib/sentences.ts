/** An answer cut into sentences, so the first one can be heard while the next is made. */
export function sentences(text: string): string[] {
  return text.split(/\n+|(?<=[^\d][.!?])\s+(?=[¿¡A-ZÁÉÍÓÚÑ0-9])/).map((s) => s.trim()).filter(Boolean);
}
