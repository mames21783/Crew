// The rules of "Report a problem", with no database or network, so they can be tested.

export const PROBLEM_STATUSES = ["new", "fixing", "fixed", "wont_fix"] as const;
export type ProblemStatus = (typeof PROBLEM_STATUSES)[number];

/** Largest picture the server accepts (the phone sends a JPEG, usually well under 1 MB). */
export const MAX_PROBLEM_IMAGE_BYTES = 3 * 1024 * 1024;
/** Reports one person can send in a day (stops a stuck button or a demo visitor from flooding HQ). */
export const PROBLEM_DAILY_LIMIT = 30;
export const DEMO_PROBLEM_DAILY_LIMIT = 5;

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** The file ending for a picture, or null when it isn't one we keep. */
export function imageExtension(type: string | null | undefined): string | null {
  return IMAGE_TYPES[String(type ?? "").split(";")[0].trim().toLowerCase()] ?? null;
}

/** Short, single-line, trimmed text from a form field. */
export function field(value: unknown, max: number): string {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Only a path inside the app ("/estimates/3?x=1"), never a full address someone typed. */
export function safePath(value: unknown): string {
  const v = String(value ?? "").trim();
  if (!v.startsWith("/") || v.startsWith("//")) return "";
  return v.replace(/[\r\n\t]/g, "").slice(0, 500);
}

/** "iPhone · iOS 18.2 · Safari" from a browser's user agent. Plain words for HQ. */
export function describeDevice(userAgent: string | null | undefined): string {
  const ua = String(userAgent ?? "");
  if (!ua) return "Unknown device";
  let device = "Computer";
  let os = "";
  const ios = ua.match(/(iPhone|iPad|iPod).*?OS (\d+)[_.](\d+)/);
  const android = ua.match(/Android (\d+(?:\.\d+)?)/);
  if (ios) {
    device = ios[1];
    os = `iOS ${ios[2]}.${ios[3]}`;
  } else if (android) {
    device = /Mobile/.test(ua) ? "Android phone" : "Android tablet";
    os = `Android ${android[1]}`;
  } else if (/Macintosh/.test(ua)) {
    // iPads ask for the desktop site and say "Macintosh"; touch gives them away on the client.
    device = "Mac";
  } else if (/Windows/.test(ua)) {
    device = "Windows PC";
  } else if (/CrOS/.test(ua)) {
    device = "Chromebook";
  } else if (/Linux/.test(ua)) {
    device = "Linux computer";
  }
  const browser = /CriOS|Chrome\//.test(ua) && !/Edg\//.test(ua) ? "Chrome"
    : /Edg\//.test(ua) ? "Edge"
      : /FxiOS|Firefox\//.test(ua) ? "Firefox"
        : /SamsungBrowser/.test(ua) ? "Samsung Internet"
          : /Safari\//.test(ua) ? "Safari"
            : "";
  return [device, os, browser].filter(Boolean).join(" · ");
}

/** What the WhatsApp alert says about who reported it: "Luis (Rivera Painting)". */
export function whoReported(reporter: string, business: string): string {
  const r = reporter.trim();
  const b = business.trim();
  if (r && b && r !== b) return `${r} (${b})`;
  return r || b || "Someone";
}

export const HELP_KINDS = ["problem", "question", "other"] as const;
export type HelpKind = (typeof HELP_KINDS)[number];

/** The kind they picked in the form, or "" (they talked, or picked "Something else"). */
export function helpKind(value: unknown): HelpKind | "" {
  return (HELP_KINDS as readonly unknown[]).includes(value) ? (value as HelpKind) : "";
}

export type HelpEmail = {
  id: string; summary: string; kind: string; note: string; who: string; role: string; page: string; pageTitle: string;
  device: string; userAgent: string; appLang: string; localTime: string; errors: string; hasPicture: boolean; link: string;
  /** What Lupe, the automatic helper, told them first. */
  helperTalk?: string;
  /** The number and time to call them back, if they asked. */
  call?: string;
};

export const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * The copy of a help request that goes to Cuadrix's own mailbox. The picture is
 * never in it: it can show an owner's customers, so it stays behind the HQ sign-in.
 */
export function helpEmail(v: HelpEmail): { subject: string; text: string; html: string } {
  const label = v.kind === "problem" ? "Problem" : v.kind === "question" ? "Question" : "Help request";
  const first = field(v.summary || v.note || "(no words, picture only)", 90);
  const sections: [string, string][] = [
    ...(v.call ? [["Call them back", v.call] as [string, string]] : []),
    ["What they need", v.summary || "(no summary was made, read their own words)"],
    ["Their own words", v.note || "(none)"],
    ...(v.helperTalk ? [["What Lupe told them first", v.helperTalk] as [string, string]] : []),
    ["From", [v.who, v.role].filter(Boolean).join(" · ")],
    ["Screen", [v.page || "unknown", v.pageTitle].filter(Boolean).join(" · ")],
    ["Device", [v.device, v.userAgent].filter(Boolean).join("\n")],
    ["App language", v.appLang === "en" ? "English" : v.appLang === "es" ? "Spanish" : "unknown"],
    ["Their time", v.localTime || "unknown"],
    ["Errors the browser saw", v.errors || "(none)"],
    ["Picture of their screen", v.hasPicture ? "Yes, in HQ (sign-in needed)" : "None"],
    ["Open in HQ", v.link],
    ["Request id", v.id],
  ];
  return {
    subject: `Help: ${v.call ? "Call back, " : ""}${label} from ${field(v.who, 80)}: ${first}`,
    text: sections.map(([k, s]) => `${k}:\n${s}`).join("\n\n"),
    html: sections.map(([k, s]) => `<p><strong>${k}</strong><br>${escapeHtml(s).replace(/\n/g, "<br>")}</p>`).join("\n"),
  };
}
