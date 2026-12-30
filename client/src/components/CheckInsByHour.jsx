// Admin dashboard: how many students checked in during each hour today, so busy hours stand out
import React, { useState } from "react";
import ActivityRibbon from "./reactbits/ActivityRibbon";

const hourInIST = (iso) =>
  Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(new Date(iso)));
const hourName = (hour) => `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;

// One point per hour, from just before the first check-in to just after the last one.
// The line stops at the present hour: later hours have not happened yet.
const countByHour = (visits) => {
  const hours = visits.map((v) => hourInIST(v.checkInAt));
  const first = Math.max(0, Math.min(...hours) - 1);
  const latest = Math.max(...hours);
  const end = Math.min(latest + 1, Math.max(latest, hourInIST(new Date())));
  return Array.from({ length: end - first + 1 }, (_, i) => ({
    label: hourName(first + i),
    value: hours.filter((h) => h === first + i).length,
  }));
};

const CheckInsByHour = ({ visits }) => {
  const [picked, setPicked] = useState(null); // null: show the busiest hour
  if (!visits.length) return null; // "Latest activity" below already says there are no visits

  const data = countByHour(visits);
  const busiest = data.reduce((best, point, i) => (point.value > data[best].value ? i : best), 0);
  const selected = Math.min(picked ?? busiest, data.length - 1);

  const { label, value } = data[selected];

  return (
    // A mouse that leaves puts the busiest hour back. A finger keeps the hour it picked,
    // because lifting it also counts as leaving.
    <div className="mb-3" onPointerLeave={(e) => e.pointerType === "mouse" && setPicked(null)}>
      <ActivityRibbon
        data={data}
        label="Check-ins by hour"
        unit={`${value === 1 ? "check-in" : "check-ins"} at ${label} · ${visits.length} today`}
        index={selected}
        onIndexChange={setPicked}
        color="var(--color-brand-strong)"
        width="100%"
        height={90}
        showDelta={false}
        showGrid={false}
      />
    </div>
  );
};

export default CheckInsByHour;
