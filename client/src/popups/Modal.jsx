import React from "react";
import { X } from "lucide-react";

// Shared frame for the student popups
const Modal = ({ title, subtitle, icon, onClose, width = "md:w-[560px]", children }) => (
  <div
    className="fixed inset-0 bg-black/60 backdrop-blur-sm p-5 flex items-center justify-center z-[100]"
    onMouseDown={(e) => e.target === e.currentTarget && onClose()}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={`w-full ${width} max-h-full overflow-y-auto bg-white rounded-3xl shadow-2xl border border-gray-100 p-8`}
    >
      <header className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-3">
          {icon && <div className="p-2 bg-orange-100 rounded-xl text-orange-600">{icon}</div>}
          <div>
            <h3 className="text-xl font-bold text-gray-900 tracking-tight">{title}</h3>
            {subtitle && <p className="text-xs text-gray-400">{subtitle}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="p-1.5 rounded-lg text-gray-400 hover:text-gray-900 hover:bg-gray-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </header>
      {children}
    </div>
  </div>
);

export default Modal;
