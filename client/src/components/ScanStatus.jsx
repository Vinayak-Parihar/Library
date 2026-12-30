// Under the greeting on the scan screen: is the student inside, and is the library open
import React, { useCallback, useEffect, useState } from "react";
import { DoorClosed, DoorOpen } from "lucide-react";
import { LIBRARY_SCANNED, fetchMyLibrary, formatTime, libraryText } from "../api/library";

const ScanStatus = () => {
  const [data, setData] = useState(null);

  // Only extra information: if it cannot be loaded, scanning still works, so say nothing
  const load = useCallback(() => {
    fetchMyLibrary()
      .then((reply) => setData(reply?.status ? reply : null))
      .catch(() => setData(null));
  }, []);

  useEffect(() => {
    const onReturn = () => document.visibilityState === "visible" && load();
    load();
    window.addEventListener(LIBRARY_SCANNED, load);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      window.removeEventListener(LIBRARY_SCANNED, load);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [load]);

  const inside = data?.current;
  const Icon = inside ? DoorOpen : DoorClosed;

  return (
    // The height is kept while loading, so the camera does not jump down
    <div className="mt-3 min-h-[3.75rem]" role="status">
      {data && (
        <>
          <p className={`m-0 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-semibold ${inside ? "bg-green-500/20 text-green-300" : "bg-white/10 text-white"}`}>
            <Icon className="w-4 h-4" aria-hidden="true" />
            {inside ? `Inside since ${formatTime(inside.checkInAt)}` : "Not checked in"}
          </p>
          <p className="m-0 mt-1.5 text-xs text-white/70">{libraryText(data.status)}</p>
        </>
      )}
    </div>
  );
};

export default ScanStatus;
