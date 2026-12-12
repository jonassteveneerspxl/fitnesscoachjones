import { registerSW } from "virtual:pwa-register";

const HOUR_MS = 60 * 60 * 1000;

/**
 * Registreert de service worker en zoekt zelf naar een nieuwe versie: zodra je de app weer opent of ernaar
 * terugkeert (een tabblad dat uren op de achtergrond stond), en daarnaast elk uur. Zo blijft een telefoon niet
 * dagen op een oude versie hangen. Een gevonden update wordt automatisch geladen (`registerType: "autoUpdate"`);
 * je concept blijft bewaard in de browser.
 */
export function registerServiceWorker(): void {
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      const check = () => {
        if (typeof navigator !== "undefined" && navigator.onLine === false) return;
        registration.update().catch(() => undefined);
      };
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") check();
      });
      window.setInterval(check, HOUR_MS);
    },
  });
}
