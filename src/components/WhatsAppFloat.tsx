import { SITE, whatsappLink } from "@/lib/site";

// Floating WhatsApp button, present on every page via the root layout.
export function WhatsAppFloat() {
  return (
    <a
      href={whatsappLink()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Message us on WhatsApp: ${SITE.whatsappDefaultMessage}`}
      className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-sage px-4 py-3 text-white shadow-lg transition-transform hover:scale-105"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
        <path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.3A10 10 0 1 0 12 2Zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 20Zm4.4-6c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.2-.4.2-.4.6-1.2.1-.2 0-.4 0-.5l-.7-1.7c-.2-.4-.4-.4-.5-.4h-.4c-.2 0-.5.1-.7.3-.8.8-1 1.9-.7 3 .6 1.8 2.1 3.4 3.8 4.3.5.3 1.2.5 1.8.6.6.1 1.1.1 1.6-.1.5-.2.9-.6 1.2-.9.3-.4.5-.8.5-1.1.1-.3.3-.6 0-.8l-1-.8Z" />
      </svg>
      <span className="text-sm font-medium">Chat with us</span>
    </a>
  );
}
