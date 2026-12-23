// Text the way it should be said out loud. Kept free of server and browser code
// so both sides can use it and it can be unit tested.

type Lang = "es" | "en";

/** "1200 dollars and 50 cents" / "1200 dólares con 50 centavos". */
export function spokenMoney(cents: number, lang: Lang): string {
  const whole = Math.floor(Math.abs(cents) / 100);
  const rest = Math.round(Math.abs(cents)) % 100;
  // No thousands separator: some Spanish voices read the comma as a decimal point.
  if (lang === "es") {
    const dollars = `${whole} ${whole === 1 ? "dólar" : "dólares"}`;
    return rest ? `${dollars} con ${rest} ${rest === 1 ? "centavo" : "centavos"}` : dollars;
  }
  const dollars = `${whole} ${whole === 1 ? "dollar" : "dollars"}`;
  return rest ? `${dollars} and ${rest} ${rest === 1 ? "cent" : "cents"}` : dollars;
}

/**
 * The name Cuadrix the way it's said: "quad-reeks". English voices read the real spelling
 * as "quad-ricks" or worse, so they get it spelled by sound. Spanish voices read it right.
 */
export function sayName(text: string, lang: Lang): string {
  return lang === "en" ? text.replace(/\bcuadrix\b/gi, "Quadreeks") : text;
}

/**
 * Free text (a translation, a line on an estimate) ready to be spoken. A Mexican
 * voice may read "$1,200" as pesos, so prices are written out as dollars.
 */
export function speakable(text: string, lang: Lang): string {
  return sayName(text, lang)
    .replace(/\$\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{2}))?(?![\d,.]*\d)/g, (_, whole: string, cents?: string) =>
      spokenMoney(Number(whole.replace(/,/g, "")) * 100 + Number(cents ?? 0), lang))
    // Emoji and bullets are read by name ("bullet", "house with garden").
    .replace(/[\p{Extended_Pictographic}\u{FE0F}•*_]/gu, " ")
    .replace(/[ \t]+/g, " ")
    .trim();
}
