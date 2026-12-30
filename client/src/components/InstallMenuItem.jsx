// "Install app" in the profile menu. Shows nothing once the app is installed
import React, { useId, useState } from "react";
import { Download } from "lucide-react";
import useInstall from "../hooks/useInstall";
import { install } from "../utils/install";

const InstallMenuItem = ({ onInstall }) => {
  const { available, offer, steps } = useInstall();
  const [showSteps, setShowSteps] = useState(false);
  const stepsId = useId();

  if (!available) return null;

  const handleClick = () => {
    if (!offer) return setShowSteps((shown) => !shown);
    install(); // must run in the click itself, or Chrome refuses the dialog
    onInstall();
  };

  return (
    <>
      <button
        type="button"
        role="menuitem"
        tabIndex={-1}
        onClick={handleClick}
        aria-expanded={offer ? undefined : showSteps}
        aria-describedby={!offer && showSteps ? stepsId : undefined}
        className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 bg-transparent px-3 py-[9px] text-left font-sans hover:bg-cream-deep focus-visible:bg-cream-deep max-md:min-h-11"
      >
        <span aria-hidden="true" className="flex h-[26px] w-[26px] items-center justify-center rounded-lg bg-line-soft text-ink-soft">
          <Download size={12} />
        </span>
        <span className="text-[13px] font-medium text-ink-mid">Install app</span>
      </button>
      {!offer && showSteps && (
        <p role="none" id={stepsId} className="m-0 px-3 pb-2 font-sans text-[12px] leading-relaxed text-ink-strong">
          {steps}
        </p>
      )}
    </>
  );
};

export default InstallMenuItem;
