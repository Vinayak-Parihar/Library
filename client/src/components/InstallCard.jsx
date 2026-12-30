// Student dashboard: how to put the scanner on the phone's home screen
import React, { useState } from "react";
import { Smartphone, X } from "lucide-react";
import useInstall from "../hooks/useInstall";
import { install } from "../utils/install";

import Button from "./ui/Button";
const DISMISSED = "installCardDismissed";

const InstallCard = () => {
  const { available, offer, phone, steps } = useInstall();
  const [hidden, setHidden] = useState(() => localStorage.getItem(DISMISSED) === "true");

  if (hidden || !phone || !available) return null; // computers use the profile menu

  const dismiss = () => {
    localStorage.setItem(DISMISSED, "true");
    setHidden(true);
  };

  return (
    <section aria-label="Add the scanner to your home screen" className="relative rounded-2xl bg-white border-[1.5px] border-orange-200 p-4 pr-11 mb-4 flex items-start gap-3">
      <Smartphone className="w-6 h-6 shrink-0 text-orange-700" />
      <div>
        <p className="m-0 text-[14px] font-semibold text-ink">Scan faster from your home screen</p>
        <p className="m-0 mt-1 text-[13px] text-ink-strong">
          {offer ? "Add the scanner as an app. It opens straight to the camera." : steps}
        </p>
        {offer && (
          <Button size="sm" className="mt-3" onClick={async () => (await install()) && dismiss()}>
            Install
          </Button>
        )}
      </div>
      <button type="button" onClick={dismiss} aria-label="Hide this tip" className="btn btn-ghost btn-icon btn-sm absolute right-1.5 top-1.5">
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </section>
  );
};

export default InstallCard;
