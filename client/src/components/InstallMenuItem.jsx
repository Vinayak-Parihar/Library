// "Install app" in the profile menu. Shows nothing once the app is installed
import React, { useState } from "react";
import { Download } from "lucide-react";
import useInstall from "../hooks/useInstall";
import { install } from "../utils/install";

const InstallMenuItem = ({ onInstall }) => {
  const { available, offer, steps } = useInstall();
  const [showSteps, setShowSteps] = useState(false);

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
        onClick={handleClick}
        aria-expanded={offer ? undefined : showSteps}
        className="w-full flex items-center gap-2.5 px-3 py-[9px] rounded-[10px] border-0 bg-transparent hover:bg-[#f5ede0] cursor-pointer"
        style={{ fontFamily: "system-ui" }}
      >
        <span className="w-[26px] h-[26px] rounded-lg bg-[#f0e8d8] flex items-center justify-center">
          <Download size={12} color="#a89070" />
        </span>
        <span className="text-xs font-semibold text-[#4a3728]">Install app</span>
      </button>
      {!offer && showSteps && (
        <p className="m-0 px-3 pb-2 text-[11px] leading-relaxed text-[#6b563c]" style={{ fontFamily: "system-ui" }}>
          {steps}
        </p>
      )}
    </>
  );
};

export default InstallMenuItem;
