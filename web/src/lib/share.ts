/** Links that open the owner's own WhatsApp, texting or email app with the message filled in. */
export function shareLinks(
  customer: { phone: string; email: string } | null,
  body: string,
  subject: string,
) {
  const tel = customer?.phone.replace(/[^\d+]/g, "") ?? "";
  // "?&body=" works on both iPhone and Android.
  const smsHref = tel ? `sms:${tel}?&body=${encodeURIComponent(body)}` : null;
  // WhatsApp wants digits with the country code; a 10-digit number is a US one.
  const waDigits = tel.replace(/\D/g, "");
  const waNumber = waDigits.length === 10 && !tel.startsWith("+") ? `1${waDigits}` : waDigits;
  const whatsappHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(body)}`;
  const mailHref = `mailto:${encodeURIComponent(customer?.email ?? "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { smsHref, whatsappHref, mailHref };
}
