// Site-wide config. Keep business numbers here so copy can change in one
// place. The WhatsApp number is a placeholder until the team confirms it.
export const SITE = {
  name: "Vegh Studio",
  tagline: "Boring shirt? Make it yours.",
  // Full country-code number, no "+". Fill in the team's real WhatsApp number.
  whatsappNumber: "919999999999",
  whatsappDefaultMessage: "Hi! I want to customize a garment.",
  instagramHandle: "veghstudio",
} as const;

export function whatsappLink(message?: string) {
  const text = encodeURIComponent(message ?? SITE.whatsappDefaultMessage);
  return `https://wa.me/${SITE.whatsappNumber}?text=${text}`;
}
