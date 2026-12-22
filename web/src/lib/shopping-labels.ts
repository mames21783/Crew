import type { Dict } from "@/lib/dictionary";

/** Only plain strings go to the client list (the dictionary also holds functions). */
export const shoppingLabels = (t: Dict) => ({
  forStore: t.shopForStore, forCrew: t.shopForCrew, addAddress: t.shopAddAddress, send: t.shopSend,
  whatsapp: "WhatsApp", text: t.shopText, email: t.shopEmail, copy: t.shopCopy, copied: t.shopCopied,
  got: t.shopGot, total: t.shopTotal, empty: t.shopEmpty, subject: t.shopSubject,
});

/** Words for FileButton (plain strings only). */
export const fileLabels = (t: Dict) => ({ working: t.fileWorking, failed: t.fileFailed, shareAgain: t.fileShareAgain });
