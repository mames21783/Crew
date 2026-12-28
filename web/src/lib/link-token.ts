/**
 * The secret at the end of a customer's link (/e, /i and /s).
 * New ones are 16 letters and numbers (0063_short_links.sql); links sent before that have
 * 64 characters and must keep working.
 */
export const isLinkToken = (token: string) => /^[0-9a-z]{16,128}$/.test(token);
