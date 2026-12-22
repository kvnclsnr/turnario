import { create } from 'zustand';

/** Only Chromium browsers fire this event, so its absence is a normal case. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallState {
  installed: boolean;
  promptEvent: InstallPromptEvent | null;
  install: () => Promise<void>;
}

export const useInstallStore = create<InstallState>((set, get) => ({
  installed: false,
  promptEvent: null,
  install: async () => {
    const { promptEvent } = get();
    if (!promptEvent) return;
    const { outcome } = await promptEvent.prompt();
    set({ promptEvent: null, installed: outcome === 'accepted' });
  },
}));

/** Must run early: the browser can fire the event before the interface is ready. */
export function listenForInstall(): void {
  // Older iPhones only tell it through their own property.
  const onHomeScreen = 'standalone' in navigator && navigator.standalone === true;
  useInstallStore.setState({ installed: onHomeScreen || window.matchMedia('(display-mode: standalone)').matches });
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    useInstallStore.setState({ promptEvent: event as InstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => useInstallStore.setState({ installed: true, promptEvent: null }));
}
