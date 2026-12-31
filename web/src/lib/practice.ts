import { normalizePhone } from "./phone.ts";

// The first steps have the owner send an estimate to themselves. Then they may also accept and sign it,
// though they're signed in as the business. Never for anyone else: only the customer signs.

type Person = { name: string; phone: string };

const words = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

export function isOwnerThemselves(
  owner: Person & { signInPhone?: string | null },
  customer: Person & { /** The first customer this business ever added. */ first: boolean },
): boolean {
  const phone = normalizePhone(customer.phone);
  if (phone && [owner.phone, owner.signInPhone ?? ""].some((p) => normalizePhone(p) === phone)) return true;
  const mine = words(owner.name), theirs = words(customer.name);
  if (!mine.length || !theirs.length) return false;
  // Two people can share a name: a first name alone only counts for the very first customer.
  if (mine.length > 1 && mine.join(" ") === theirs.join(" ")) return true;
  return customer.first && (mine.every((w) => theirs.includes(w)) || theirs.every((w) => mine.includes(w)));
}
