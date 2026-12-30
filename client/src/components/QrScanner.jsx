import React, { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { CameraOff } from "lucide-react";

// The corners close in, then breathe, while a line sweeps down and up. Its glow trails
// behind, so there is one above the line (going down) and one below (going up).
// Only transform and opacity move: they stay smooth while frames are being decoded.
const ANIMATION = `
  @keyframes qr-enter { from { transform: scale(1.25); opacity: 0 } to { transform: none; opacity: 1 } }
  @keyframes qr-breathe { 50% { transform: scale(1.04) } }
  @keyframes qr-sweep { 0%, 100% { transform: translateY(4%) } 50% { transform: translateY(96%) } }
  @keyframes qr-trail-down { 0%, 50%, 100% { opacity: 0 } 12%, 38% { opacity: 1 } }
  @keyframes qr-trail-up { 0%, 50%, 100% { opacity: 0 } 62%, 88% { opacity: 1 } }
  .qr-enter { animation: qr-enter 0.45s ease-out both }
  .qr-breathe { animation: qr-breathe 1.8s ease-in-out 0.45s infinite }
  .qr-sweep { animation: qr-sweep 2.8s ease-in-out infinite }
  .qr-trail-down { opacity: 0; animation: qr-trail-down 2.8s linear infinite }
  .qr-trail-up { opacity: 0; animation: qr-trail-up 2.8s linear infinite }
  @media (prefers-reduced-motion: reduce) {
    .qr-enter, .qr-breathe, .qr-trail-down, .qr-trail-up { animation: none }
    .qr-sweep { animation: none; transform: translateY(50%) }
  }
`;

const CORNERS = [
  "top-0 left-0 border-t-[5px] border-l-[5px] rounded-tl-3xl",
  "top-0 right-0 border-t-[5px] border-r-[5px] rounded-tr-3xl",
  "bottom-0 left-0 border-b-[5px] border-l-[5px] rounded-bl-3xl",
  "bottom-0 right-0 border-b-[5px] border-r-[5px] rounded-br-3xl",
];

// The aiming frame drawn over the camera picture
const Viewfinder = ({ className = "w-[70%]" }) => (
  <div className={`qr-enter relative aspect-square ${className}`} aria-hidden="true">
    <style>{ANIMATION}</style>
    {/* Dims everything outside the frame */}
    <div className="absolute inset-0 rounded-3xl shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]" />
    <div className="absolute inset-0 overflow-hidden rounded-3xl">
      <div className="qr-sweep absolute inset-0">
        <div className="qr-trail-down absolute inset-x-3 bottom-full h-1/4 bg-gradient-to-t from-orange-500/60 to-transparent" />
        <div className="absolute inset-x-1 top-0 -translate-y-1/2 h-1 rounded-full bg-orange-500 shadow-[0_0_12px_2px_rgba(249,115,22,0.8)]" />
        <div className="qr-trail-up absolute inset-x-3 top-0 h-1/4 bg-gradient-to-b from-orange-500/60 to-transparent" />
      </div>
    </div>
    <div className="qr-breathe absolute inset-0">
      {CORNERS.map((corner) => (
        <span key={corner} className={`absolute w-1/4 h-1/4 border-orange-500 ${corner}`} />
      ))}
    </div>
  </div>
);

// Reading a picture is heavy work for a phone, and taps wait until it is done. So rest
// between reads, and read a small copy: plenty for the door QR.
const PAUSE_MS = 200;
const READ_SIZE = 480; // pixels

// Camera view that reads the first QR code it sees and passes its text to onResult.
// Browsers allow the camera only on HTTPS (or localhost); the caller checks canUseCamera().
// full: the picture fills the whole screen behind the page, and only the aiming frame takes room.
// The frame must stay near the middle of the screen, because that is the part that is read.
const QrScanner = ({ onResult, full = false }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const doneRef = useRef(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let stream;
    let timer;
    let cancelled = false;

    const tick = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (cancelled || doneRef.current || !video || !canvas) return;
      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        // Only the middle square of the camera picture, which is what the screen shows
        const { videoWidth: w, videoHeight: h } = video;
        const side = Math.min(w, h);
        const size = Math.min(side, READ_SIZE);
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
        const code = jsQR(ctx.getImageData(0, 0, size, size).data, size, size, { inversionAttempts: "dontInvert" });
        if (code?.data) {
          doneRef.current = true;
          onResult(code.data);
          return;
        }
      }
      timer = setTimeout(tick, PAUSE_MS);
    };

    navigator.mediaDevices
      .getUserMedia({
        // A sharper picture when it covers the whole screen
        video: { facingMode: "environment", ...(full && { width: { ideal: 1280 }, height: { ideal: 720 } }) },
        audio: false,
      })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        videoRef.current.srcObject = s;
        videoRef.current.play().catch(() => {});
        tick();
      })
      .catch((e) => {
        setError(
          e.name === "NotAllowedError"
            ? "Camera permission was denied. Allow camera access in your browser settings."
            : "Could not open the camera."
        );
      });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onResult, full]);

  if (full) {
    if (error) {
      return (
        <div className="relative rounded-3xl bg-white/10 px-6 py-10 text-center text-white" role="alert">
          <CameraOff className="w-10 h-10 mx-auto mb-3 text-orange-400" />
          <p className="m-0 text-sm">{error}</p>
        </div>
      );
    }
    return (
      <>
        <video ref={videoRef} playsInline muted className="fixed inset-0 w-full h-full object-cover" />
        <Viewfinder className="scan-aim mx-auto" />
        <canvas ref={canvasRef} className="hidden" />
      </>
    );
  }

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-dark flex items-center justify-center">
      {error ? (
        <div className="text-center text-white px-6">
          <CameraOff className="w-10 h-10 mx-auto mb-3 text-orange-400" />
          <p className="m-0 text-sm">{error}</p>
        </div>
      ) : (
        <>
          <video ref={videoRef} playsInline muted className="absolute inset-0 w-full h-full object-cover" />
          <Viewfinder />
        </>
      )}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};

export default QrScanner;
