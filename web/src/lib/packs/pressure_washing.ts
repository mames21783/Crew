import { fmt, lines, type Pack } from "./types.ts";

export const pressureWashing: Pack = {
  id: "pressure_washing",
  trade: "pressure_washing",
  es: "Lavado a presión",
  en: "Pressure washing",
  materials: {
    pw_house_sqft: { es: "Lavado de casa (por pie²)", en: "House wash (per sq ft)", kind: "labor", cents: 25 },
    pw_flat_sqft: { es: "Lavado de concreto (por pie²)", en: "Concrete cleaning (per sq ft)", kind: "labor", cents: 20 },
    pw_deck_sqft: { es: "Lavado de deck o cerca (por pie²)", en: "Deck or fence wash (per sq ft)", kind: "labor", cents: 50 },
    pw_seal_sqft: { es: "Sellar deck (por pie²)", en: "Deck sealing (per sq ft)", kind: "labor", cents: 100 },
    pw_chemical_gallon: { es: "Químico de limpieza (galón)", en: "Cleaning solution (gallon)", kind: "material", cents: 1000 },
    pw_sealer_gallon: { es: "Sellador para deck (galón)", en: "Deck sealer (gallon)", kind: "material", cents: 4000 },
  },
  settings: {
    pw_sqft_per_chemical_gallon: { es: "Pies² por galón de químico", en: "Sq ft per gallon of solution", value: 500 },
    pw_sqft_per_sealer_gallon: { es: "Pies² por galón de sellador", en: "Sq ft per gallon of sealer", value: 250 },
  },
  fields: [
    { id: "house_sqft", type: "number", value: null, placeholder: "2000", es: "Paredes de la casa (pies²)", en: "House walls (sq ft)" },
    { id: "flat_sqft", type: "number", value: null, es: "Entrada, banquetas, patio (pies²)", en: "Driveway, walks, patio (sq ft)" },
    { id: "deck_sqft", type: "number", value: null, es: "Deck o cerca (pies²)", en: "Deck or fence (sq ft)" },
    { id: "seal", type: "check", value: false, es: "Sellar el deck", en: "Seal the deck" },
  ],
  compute: ({ num, check, rule, line }) => {
    const house = num("house_sqft");
    const flat = num("flat_sqft");
    const deck = num("deck_sqft");
    const washed = house + flat + deck;
    const chemical = washed > 0 ? Math.ceil((house + deck) / Math.max(1, rule("pw_sqft_per_chemical_gallon"))) : 0;
    const seal = check("seal") ? deck : 0;
    const sealer = seal > 0 ? Math.ceil(seal / Math.max(1, rule("pw_sqft_per_sealer_gallon"))) : 0;
    return {
      numbers: { washed, chemical, sealer },
      summary: { es: `${fmt(washed)} pies² a lavar`, en: `${fmt(washed)} sq ft to wash` },
      lines: lines(
        line("pw_house_sqft", house, { es: `${fmt(house)} pies²`, en: `${fmt(house)} sq ft` }),
        line("pw_flat_sqft", flat, { es: `${fmt(flat)} pies²`, en: `${fmt(flat)} sq ft` }),
        line("pw_deck_sqft", deck, { es: `${fmt(deck)} pies²`, en: `${fmt(deck)} sq ft` }),
        line("pw_chemical_gallon", chemical, { es: `Casa y deck, ${rule("pw_sqft_per_chemical_gallon")} pies² por galón`, en: `House and deck, ${rule("pw_sqft_per_chemical_gallon")} sq ft per gallon` }),
        line("pw_seal_sqft", seal, { es: `${fmt(seal)} pies²`, en: `${fmt(seal)} sq ft` }),
        line("pw_sealer_gallon", sealer, { es: `${rule("pw_sqft_per_sealer_gallon")} pies² por galón`, en: `${rule("pw_sqft_per_sealer_gallon")} sq ft per gallon` }),
      ),
    };
  },
};
