import type { TradeKey } from "./trades";

// The short list above Talk on a new estimate: what to say so the price comes out right the first
// time. Four or five things that change the price, the most important first. Nothing here is required.
export const TELL_ME: Record<TradeKey, { es: string[]; en: string[] }> = {
  landscaping: { es: ["Qué trabajo es", "Tamaño del jardín", "Materiales", "Una vez o cada semana"], en: ["What work it is", "Size of the yard", "Materials", "One time or every week"] },
  cleaning: { es: ["Tamaño de la casa", "Cuartos y baños", "Normal, profunda o mudanza", "Cada cuánto", "Horno, refrigerador, ventanas"], en: ["Size of the home", "Bedrooms and bathrooms", "Regular, deep or move-out", "How often", "Oven, fridge, windows"] },
  construction: { es: ["Qué se va a hacer", "Medidas", "Materiales y quién los compra", "Qué hay que quitar", "Permiso"], en: ["What work it is", "Measurements", "Materials and who buys them", "What to tear out", "Permit"] },
  painting: { es: ["Cuántos cuartos", "Tamaño", "Cuántas manos", "Techos y molduras", "Quién compra la pintura"], en: ["How many rooms", "Size", "How many coats", "Ceilings and trim", "Who buys the paint"] },
  concrete: { es: ["Largo y ancho", "Grueso", "Quitar concreto viejo", "Acabado"], en: ["Length and width", "Thickness", "Old concrete to remove", "Finish"] },
  drywall: { es: ["Cuántos cuartos", "Tamaño", "Si va el techo", "Si lleva textura", "Quién compra el material"], en: ["How many rooms", "Size", "Ceiling or not", "Texture or not", "Who buys the materials"] },
  roofing: { es: ["Tamaño de la casa", "Qué tan inclinado", "Material", "Capas que hay que quitar", "Permiso"], en: ["Size of the house", "How steep", "Material", "Layers to tear off", "Permit"] },
  fencing: { es: ["Cuántos pies", "Material", "Altura", "Cuántas puertas", "Quitar la cerca vieja"], en: ["How many feet", "Material", "Height", "How many gates", "Old fence to remove"] },
  pavers: { es: ["Patio, camino o muro", "Tamaño", "Material", "Qué hay que quitar"], en: ["Patio, path or wall", "Size", "Material", "What to take out"] },
  flooring: { es: ["Cuántos cuartos", "Tamaño", "Tipo de piso", "Quitar el piso viejo", "Zoclo nuevo"], en: ["How many rooms", "Size", "Type of floor", "Old floor to remove", "New baseboard"] },
  tile: { es: ["Dónde va", "Tamaño", "Tipo de azulejo", "Quitar el viejo", "Quién compra el azulejo"], en: ["Where it goes", "Size", "Type of tile", "Old tile to remove", "Who buys the tile"] },
  decks: { es: ["Largo y ancho", "Altura", "Material", "Escalones y barandal", "Permiso"], en: ["Length and width", "Height", "Material", "Stairs and railing", "Permit"] },
  siding: { es: ["Tamaño de las paredes", "Material", "Puertas y ventanas", "Quitar el siding viejo"], en: ["Size of the walls", "Material", "Doors and windows", "Old siding to remove"] },
  gutters: { es: ["Cuántos pies", "Cuántas bajadas", "Cuántos pisos", "Quitar las viejas", "Protectores"], en: ["How many feet", "How many downspouts", "How many floors", "Old gutters to remove", "Gutter guards"] },
  framing: { es: ["Cuántos pies de pared", "Altura", "Puertas y ventanas", "Quién compra la madera"], en: ["How many feet of wall", "Height", "Doors and windows", "Who buys the lumber"] },
  moving: { es: ["Cuántas recámaras", "De dónde a dónde", "Escaleras o elevador", "Piano o cosas pesadas", "Si vas a empacar"], en: ["How many bedrooms", "From where to where", "Stairs or elevator", "Piano or heavy items", "Packing or not"] },
  demolition: { es: ["Qué se va a quitar", "Tamaño", "Quién se lleva el escombro", "Permiso"], en: ["What comes out", "Size", "Who hauls the debris", "Permit"] },
  junk_removal: { es: ["Qué te vas a llevar", "Cuánto es", "Escaleras", "Cosas pesadas"], en: ["What you're taking", "How much there is", "Stairs", "Heavy items"] },
  pressure_washing: { es: ["Qué vas a lavar", "Tamaño", "Cuántos pisos", "Si hay que sellar"], en: ["What you're washing", "Size", "How many floors", "Sealing or not"] },
  tree_service: { es: ["Cuántos árboles", "Qué tan altos", "Cortar o podar", "Quitar el tronco", "Llevarse la madera"], en: ["How many trees", "How tall", "Cut down or trim", "Stump to remove", "Haul the wood away"] },
  masonry: { es: ["Qué vas a hacer", "Tamaño", "Material", "Qué hay que quitar"], en: ["What work it is", "Size", "Material", "What to take out"] },
  insulation: { es: ["Dónde va", "Tamaño", "Tipo", "Quitar el viejo"], en: ["Where it goes", "Size", "Type", "Old insulation to remove"] },
  windows_doors: { es: ["Cuántas ventanas", "Cuántas puertas", "De qué tipo", "Quitar las viejas", "Quién las compra"], en: ["How many windows", "How many doors", "What type", "Old ones to remove", "Who buys them"] },
  plumbing: { es: ["Qué hay que arreglar o poner", "Cuántos", "Cuántas horas", "Quién compra las piezas"], en: ["What to fix or install", "How many", "How many hours", "Who buys the parts"] },
  electrical: { es: ["Qué hay que arreglar o poner", "Cuántos", "Cuántas horas", "Quién compra las piezas"], en: ["What to fix or install", "How many", "How many hours", "Who buys the parts"] },
  hvac: { es: ["Arreglo o equipo nuevo", "Qué equipo", "De qué tamaño", "Cuántas horas"], en: ["Repair or new unit", "What unit", "What size", "How many hours"] },
  pools: { es: ["Qué trabajo es", "Tamaño de la alberca", "Una vez o cada semana", "Piezas o químicos"], en: ["What work it is", "Size of the pool", "One time or every week", "Parts or chemicals"] },
  irrigation: { es: ["Arreglo o sistema nuevo", "Cuántas zonas", "Cuántos rociadores", "Cuántas horas"], en: ["Repair or new system", "How many zones", "How many sprinkler heads", "How many hours"] },
  handyman: { es: ["Cada cosa que hay que hacer", "Cuántas son", "Cuántas horas", "Quién compra los materiales"], en: ["Each thing to do", "How many of each", "How many hours", "Who buys the materials"] },
  other: { es: ["Qué se va a hacer", "Tamaño o cantidad", "Cuántas horas", "Quién compra los materiales"], en: ["What work it is", "Size or how many", "How many hours", "Who buys the materials"] },
};

// Jobs a general business gets asked for besides the trades it picked.
const COMMON: TradeKey[] = ["painting", "drywall", "flooring", "tile", "windows_doors", "plumbing", "electrical", "fencing"];
const GENERAL: TradeKey[] = ["handyman", "construction", "other"];

/** The job buttons: the owner's own trades, plus common jobs for a handyman or a remodeler. */
export function jobChoices(trades: TradeKey[]): TradeKey[] {
  if (!trades.length) return ["other"];
  return trades.some((k) => GENERAL.includes(k)) ? [...new Set([...trades, ...COMMON])] : trades;
}
