import React, { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { X, CameraOff } from "lucide-react";

// Full-screen camera view that reads the first QR code it sees and passes its text to onResult.
// Browsers allow the camera only on HTTPS (or localhost); the caller checks isSecureContext.
const QrScanner = ({ onResult, onClose }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const doneRef = useRef(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let stream;
    let frame;
    let cancelled = false;

    const tick = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (cancelled || doneRef.current || !video || !canvas) return;
      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        const w = video.videoWidth;
        const h = video.videoHeight;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(video, 0, 0, w, h);
        const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
        if (code?.data) {
          doneRef.current = true;
          onResult(code.data);
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        videoRef.current.srcObject = s;
        videoRef.current.play().catch(() => {});
        frame = requestAnimationFrame(tick);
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
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onResult]);

  return (
    <div className="fixed inset-0 z-[200] bg-black flex flex-col">
      <div className="flex items-center justify-between p-4 text-white">
        <p className="text-sm font-semibold">Scan the QR code on the library door</p>
        <button onClick={onClose} aria-label="Close scanner" className="p-2 rounded-lg hover:bg-white/10">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="flex-1 relative flex items-center justify-center overflow-hidden">
        {error ? (
          <div className="text-center text-white px-8">
            <CameraOff className="w-10 h-10 mx-auto mb-3 text-orange-400" />
            <p className="text-sm">{error}</p>
          </div>
        ) : (
          <>
            <video ref={videoRef} playsInline muted className="absolute inset-0 w-full h-full object-cover" />
            <div className="relative w-64 h-64 rounded-3xl border-4 border-orange-500 shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]" />
          </>
        )}
        <canvas ref={canvasRef} className="hidden" />
      </div>
    </div>
  );
};

export default QrScanner;
