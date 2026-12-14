// Same friendly avatar colors as the demo; the same name always gets the same color.
const COLORS = ["#0E7C5A", "#2563eb", "#9333ea", "#db2777", "#ea580c", "#0891b2", "#4f46e5", "#65a30d"];

export function avatarColor(name: string) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}

/** "Mary Johnson" -> "MJ". */
export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}
