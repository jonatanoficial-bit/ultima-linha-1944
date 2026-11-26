type InstallChoice = "accepted" | "dismissed" | "unavailable";
type DeferredInstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferredPrompt: DeferredInstallPrompt | undefined;
const listeners = new Set<(available: boolean) => void>();
const announce = () => listeners.forEach((listener) => listener(Boolean(deferredPrompt)));

export function subscribeInstallAvailability(listener: (available: boolean) => void) {
  listeners.add(listener);
  listener(Boolean(deferredPrompt));
  return () => listeners.delete(listener);
}

/** The install prompt is browser-owned; the game never imitates an installed state. */
export async function requestInstall(): Promise<InstallChoice> {
  const prompt = deferredPrompt;
  if (!prompt) return "unavailable";
  deferredPrompt = undefined;
  announce();
  await prompt.prompt();
  return (await prompt.userChoice).outcome;
}

export function initPwa() {
  if ("serviceWorker" in navigator)
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => undefined);
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as DeferredInstallPrompt;
    announce();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = undefined;
    announce();
  });
}
