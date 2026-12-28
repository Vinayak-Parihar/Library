// Whether to offer "Install app", and how it is done on this device
import { useSyncExternalStore } from "react";
import { installOffer, isInstalledApp, knownInstalled, phoneType, subscribeInstall } from "../utils/install";

const STEPS = {
  ios: "Tap the Share button, then “Add to Home Screen”. Keep “Open as Web App” on if you see it.",
  android: "Open your browser’s ⋮ menu, then tap “Add to Home screen” or “Install app”.",
};

const useInstall = () => {
  const offer = useSyncExternalStore(subscribeInstall, installOffer); // Chrome's own dialog
  const installed = useSyncExternalStore(subscribeInstall, knownInstalled);
  const phone = phoneType();
  // Without an offer only phones have a way to add it by hand. iPhone cannot say
  // whether it is already installed, except inside the installed app itself.
  const available = !isInstalledApp() && (!!offer || (!!phone && !installed));
  return { available, offer, phone, steps: STEPS[phone] };
};

export default useInstall;
