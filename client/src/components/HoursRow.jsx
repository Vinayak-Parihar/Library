// One day in an opening hours list; today's row is highlighted
import React from "react";
import { DAY_NAMES, hoursText, todayWeekday } from "../api/library";

const HoursRow = ({ day, hours, weight = "font-semibold" }) => {
  const today = day === todayWeekday();
  return (
    <li
      aria-current={today ? "date" : undefined}
      className={`flex justify-between gap-2 -mx-2 px-2 rounded-lg ${today ? "py-1.5 bg-orange-100" : ""}`}
    >
      <span className={today ? "text-orange-700 font-bold" : "text-ink-soft"}>
        {DAY_NAMES[day]}
        {today && " · Today"}
      </span>
      <span className={`${hours ? "text-ink" : "text-red-700"} ${today ? "font-bold" : weight}`}>
        {hours ? hoursText(hours) : "Closed"}
      </span>
    </li>
  );
};

export default HoursRow;
