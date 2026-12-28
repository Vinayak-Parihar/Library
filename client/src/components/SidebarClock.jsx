import React, { useEffect, useState } from "react";

// Kept as its own component so that the once-a-second update re-renders only the clock
const SidebarClock = ({ compact = false }) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Narrow sidebar: short time and day, with the full date as a tooltip
  if (compact) {
    const [time, period] = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).split(/\s+/);
    return (
      <div className="text-center" title={now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}>
        <p className="m-0 text-sm font-bold leading-none text-[#2d1f0e]" style={{ fontFamily: "Georgia, serif" }}>{time}</p>
        <p className="mt-1 mb-0 text-[9px] font-bold uppercase tracking-widest text-[#a89070]">{period}</p>
        <p className="mt-1.5 mb-0 text-[9px] font-bold uppercase tracking-widest text-[#a89070]">
          {now.toLocaleDateString("en-US", { weekday: "short" })}
        </p>
      </div>
    );
  }

  return (
    <div className="text-center">
      <p className="m-0 text-xl font-bold leading-none text-[#2d1f0e]" style={{ fontFamily: "Georgia, serif" }}>
        {now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
      </p>
      <p className="mt-2 mb-0 text-[10px] font-bold uppercase tracking-[0.2em] text-[#a89070]">
        {now.toLocaleDateString("en-US", { weekday: "long" })}
      </p>
      <p className="mt-1 mb-0 text-[11px] text-[#a89070]">
        {now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
      </p>
    </div>
  );
};

export default SidebarClock;
