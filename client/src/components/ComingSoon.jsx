// A page that students will get later
import React from "react";
import { Hourglass } from "lucide-react";

const ComingSoon = ({ tag, title }) => (
  <main className="min-h-full bg-[#faf6f0] p-4 sm:p-7">
    <p className="text-[9px] font-extrabold tracking-[0.28em] uppercase text-orange-500 m-0 mb-1.5">{tag}</p>
    <h1 className="text-[22px] font-black text-[#2d1f0e] m-0 mb-6" style={{ fontFamily: "Georgia, serif" }}>{title}</h1>
    <div className="rounded-2xl bg-white border-[1.5px] border-dashed border-[#e8ddd0] px-6 py-20 text-center">
      <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-orange-50 border border-orange-200">
        <Hourglass className="w-6 h-6 text-orange-500" />
      </span>
      <p className="text-lg font-extrabold text-[#2d1f0e] mt-4 mb-1" style={{ fontFamily: "Georgia, serif" }}>Coming soon</p>
      <p className="text-[12px] text-[#a89070] m-0">We are still working on this. Please check back later.</p>
    </div>
  </main>
);

export default ComingSoon;
