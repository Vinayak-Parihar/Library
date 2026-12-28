// Student dashboard: how to put the scanner on the phone's home screen
import React, { useState, useSyncExternalStore } from "react";
import { Smartphone, X } from "lucide-react";
import { install, installOffer, isInstalledApp, phoneType, subscribeInstall } from "../utils/install";

const DISMISSED = "installCardDismissed";

const InstallCard = () => {
  const offer = useSyncExternalStore(subscribeInstall, installOffer);
  const [hidden, setHidden] = useState(() => localStorage.getItem(DISMISSED) === "true");
  const phone = phoneType();

  if (hidden || !phone || isInstalledApp()) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISSED, "true");
    setHidden(true);
  };

  return (
    <section aria-label="Add the scanner to your home screen" className="relative rounded-2xl bg-white border-[1.5px] border-orange-200 p-4 pr-11 mb-4 flex items-start gap-3">
      <Smartphone className="w-6 h-6 shrink-0 text-orange-500" />
      <div>
        <p className="m-0 text-[13px] font-extrabold text-[#2d1f0e]">Scan faster from your home screen</p>
        <p className="m-0 mt-1 text-[12px] text-[#6b563c]">
          {phone === "ios"
            ? "Tap the Share button, then “Add to Home Screen”. Keep “Open as Web App” on if you see it."
            : offer
            ? "Add the scanner as an app. It opens straight to the camera."
            : "Open your browser’s ⋮ menu, then tap “Add to Home screen” or “Install app”."}
        </p>
        {phone === "android" && offer && (
          <button
            type="button"
            onClick={async () => (await install()) && dismiss()}
            className="mt-3 h-9 px-5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-extrabold uppercase tracking-widest"
          >
            Install
          </button>
        )}
      </div>
      <button type="button" onClick={dismiss} aria-label="Hide this tip" className="absolute top-3 right-3 text-[#a89070] hover:text-[#2d1f0e]">
        <X className="w-4 h-4" />
      </button>
    </section>
  );
};

export default InstallCard;
