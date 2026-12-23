import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen, ArrowRight, Menu, X, Phone, MapPin, Globe, DoorOpen, DoorClosed, ScanLine, LogIn, LogOut,
  Clock, Library, Newspaper, MonitorSmartphone, Search, BookCopy, Repeat, Sparkles, FileQuestion,
  Wifi, IdCard, HandHeart, ShieldCheck, Armchair, UserRound, ChevronDown, CalendarOff,
} from "lucide-react";
import { fetchPublicStatus, hoursText, formatDate, DAY_NAMES } from "../api/library";

// Facts below come from the college website (library page, collection table as on 25 Nov 2023).
// Opening hours come from the server so they always match QR check-in.
const COLLEGE = {
  trust: "Mahatma Gandhi Vidyamandir's",
  name: "Panchavati College of Management & Computer Science",
  affiliation: "Affiliated to Savitribai Phule Pune University",
  naac: "NAAC 'B' Grade",
  address: "Panchavati, Nashik 422003",
  phone: "(0253) 2628273 / 2628280",
  website: "https://mgvpcmcs.kbhgroup.in",
  librarian: "Mrs. Sunita R. Patil",
};

const STATS = [
  { value: "4,756", label: "Volumes" },
  { value: "1,647", label: "Titles" },
  { value: "10", label: "Journals" },
  { value: "512", label: "E-books" },
  { value: "~300", label: "Reading seats" },
];

const SERVICES = [
  { icon: Search, title: "Online catalogue", desc: "Search every book and see if a copy is free before you come in." },
  { icon: Globe, title: "DELNET e-resources", desc: "Institutional DELNET membership for e-journals, e-books and theses." },
  { icon: BookCopy, title: "Reference section", desc: "Reference books and periodicals for reading inside the library." },
  { icon: Repeat, title: "Inter-library loan", desc: "Borrow from partner libraries, including L.V.H. College, Nashik." },
  { icon: Sparkles, title: "New arrivals", desc: "Recently added books are displayed so you see them first." },
  { icon: FileQuestion, title: "Question bank", desc: "Previous university question papers for exam preparation." },
  { icon: Wifi, title: "Internet access", desc: "Computers with internet for study and research." },
  { icon: HandHeart, title: "Poor Boys Fund", desc: "Textbook support for students who need it." },
];

const FACILITIES = [
  { icon: Armchair, text: "Reading hall with separate faculty and student sections" },
  { icon: Library, text: "Open access to the shelves" },
  { icon: IdCard, text: "Digital ID cards and barcode-based book issue" },
  { icon: ShieldCheck, text: "CCTV-monitored reading areas" },
  { icon: Newspaper, text: "Daily newspapers and current journals" },
  { icon: MonitorSmartphone, text: "This web app for borrowing records, due dates and check-in" },
];

const RULES = [
  "Borrow up to 2 books at a time, for 7 days.",
  "A book can be renewed once.",
  "Late return: ₹2 fine for every day after the due date.",
  "Lost or damaged books are charged at 1.5 times the book's price.",
  "Carry your library ID card. A duplicate card costs ₹50.",
  "Reference books and periodicals are for reading in the library only.",
  "Keep silence in the reading hall.",
];

const FAQS = [
  { q: "How do I get an account?", a: "Click Register and fill in your name, library number, course, class and email. You will get an OTP to verify your email. The library can also create your account for you." },
  { q: "What if I forget to check out?", a: "You are checked out automatically when the library closes. Please still scan when you leave so your time is recorded correctly." },
  { q: "Where can I see my due dates and fines?", a: "Sign in and open My Records. It lists the books you have, their due dates and any fine." },
  { q: "I lost my ID card or a book. What now?", a: "Tell the library staff at the counter. A duplicate ID card costs ₹50, and a lost book is charged at 1.5 times its price." },
];

// Footer social links. Only GitHub has an address so far; add the others when known.
const SOCIAL_ICONS = [
  { label: "Facebook", path: "M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" },
  { label: "Instagram", d: "M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z M17.5 6.5h.01 M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5z" },
  { label: "LinkedIn", d: "M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z M2 9h4v12H2z M4 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" },
  { label: "Twitter", path: "M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z" },
  { label: "YouTube", path: "M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 0 0-1.95 1.96A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58A2.78 2.78 0 0 0 3.41 19.6C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.95A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58zM9.75 15.02V8.98L15.5 12l-5.75 3.02z" },
  {
    label: "GitHub",
    href: "https://github.com/Vinayak-Parihar",
    path: "M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22",
  },
];

const SocialIcon = ({ label, href, path, d }) => (
  <a
    href={href || "#"}
    aria-label={label}
    title={label}
    {...(href ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    className="w-8 h-8 rounded-full bg-white/5 hover:bg-orange-500 flex items-center justify-center transition-all duration-200 group"
  >
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-3.5 h-3.5 text-gray-500 group-hover:text-white"
    >
      {path && <path d={path} />}
      {d && d.split(" M").map((seg, i) => <path key={i} d={i === 0 ? seg : "M" + seg} />)}
    </svg>
  </a>
);

const NAV = [
  ["About", "#about"],
  ["Hours", "#hours"],
  ["Check-in", "#check-in"],
  ["Rules", "#rules"],
  ["Contact", "#contact"],
];

// Live open/closed card, fed by the public /api/library/status endpoint
const HoursCard = ({ data, compact = false }) => {
  if (!data) {
    return <div className="h-64 rounded-3xl bg-white/60 border border-[#e8ddd0] animate-pulse" />;
  }
  const { status, holidays } = data;
  return (
    <div className="rounded-3xl bg-white border border-[#e8ddd0] shadow-xl shadow-orange-900/5 p-7">
      <div className="flex items-center justify-between mb-5">
        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-bold ${status.open ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-600 border border-red-200"}`}>
          {status.open ? <DoorOpen className="w-3.5 h-3.5" /> : <DoorClosed className="w-3.5 h-3.5" />}
          {status.open ? "Open now" : "Closed now"}
        </div>
        <Clock className="w-5 h-5 text-[#c4a882]" />
      </div>
      <p className="text-[12px] text-[#a89070] mb-1">Today</p>
      <p className="text-[22px] text-[#2d1f0e] font-serif mb-5">
        {status.holiday ? `Holiday: ${status.holiday.reason}` : status.hours ? hoursText(status.hours) : "Closed"}
      </p>
      <ul className="space-y-1.5 text-[13px]">
        {[1, 2, 3, 4, 5, 6, 0].map((d) => {
          const h = status.schedule[d];
          return (
            <li key={d} className="flex justify-between">
              <span className="text-[#a89070]">{DAY_NAMES[d]}</span>
              <span className={h ? "text-[#2d1f0e] font-medium" : "text-red-500 font-medium"}>{h ? hoursText(h) : "Closed"}</span>
            </li>
          );
        })}
      </ul>
      {!compact && holidays.length > 0 && (
        <div className="mt-5 pt-4 border-t border-[#f0e6d8]">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] font-bold text-[#a89070] mb-2">
            <CalendarOff className="w-3 h-3" /> Upcoming holidays
          </p>
          <ul className="space-y-1 text-[12px]">
            {holidays.map((h) => (
              <li key={h.id} className="flex justify-between gap-3">
                <span className="text-[#2d1f0e]">{formatDate(h.date)}</span>
                <span className="text-[#a89070] text-right">{h.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

const SectionTitle = ({ eyebrow, title, desc }) => (
  <div className="max-w-2xl mb-12">
    <div className="flex items-center gap-3 mb-4">
      <div className="w-8 h-px bg-orange-500" />
      <span className="text-[10px] uppercase tracking-[0.3em] text-orange-600 font-bold">{eyebrow}</span>
    </div>
    <h2 className="text-[32px] md:text-[38px] font-serif text-[#2d1f0e] leading-tight">{title}</h2>
    {desc && <p className="text-[15px] text-[#7a6650] mt-3 leading-relaxed">{desc}</p>}
  </div>
);

const LandingPage = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);
  const [hours, setHours] = useState(null);

  useEffect(() => {
    fetchPublicStatus()
      .then(setHours)
      .catch(() => setHours(null));
  }, []);

  return (
    <div className="min-h-screen bg-[#faf6f0] text-[#2d1f0e]" style={{ fontFamily: "system-ui, sans-serif" }}>
      {/* ── TOP BAR ── */}
      <div className="bg-[#1a1612] text-[11px] text-gray-400 px-6 md:px-10 py-2">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <span>{COLLEGE.trust} · {COLLEGE.affiliation} · {COLLEGE.naac}</span>
          <a href="tel:02532628273" className="inline-flex items-center gap-1.5 hover:text-white"><Phone className="w-3 h-3" /> {COLLEGE.phone}</a>
        </div>
      </div>

      {/* ── NAVBAR ── */}
      <header className="sticky top-0 z-50 bg-[#faf6f0]/90 backdrop-blur border-b border-[#e8ddd0]">
        <div className="max-w-6xl mx-auto px-6 md:px-10 h-16 flex items-center justify-between">
          <a href="#top" className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-orange-500 rounded-xl flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-white" />
            </div>
            <div className="leading-tight">
              <p className="font-serif text-[17px] font-bold">PCMCS Library</p>
              <p className="text-[9px] uppercase tracking-[0.2em] text-[#a89070]">Panchavati, Nashik</p>
            </div>
          </a>
          <nav className="hidden md:flex items-center gap-7">
            {NAV.map(([label, href]) => (
              <a key={href} href={href} className="text-[13px] text-[#7a6650] hover:text-orange-600 transition-colors">{label}</a>
            ))}
          </nav>
          <div className="hidden md:flex items-center gap-2">
            <Link to="/login" className="text-[12px] font-semibold text-[#2d1f0e] px-4 py-2 rounded-full hover:bg-[#f0e6d8]">Sign in</Link>
            <Link to="/register" className="text-[12px] font-semibold text-white bg-orange-500 hover:bg-orange-600 px-5 py-2.5 rounded-full shadow-md shadow-orange-500/25">Register</Link>
          </div>
          <button className="md:hidden p-2" onClick={() => setMenuOpen((o) => !o)} aria-label="Menu">
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
        {menuOpen && (
          <div className="md:hidden border-t border-[#e8ddd0] px-6 py-4 space-y-3 bg-[#faf6f0]">
            {NAV.map(([label, href]) => (
              <a key={href} href={href} onClick={() => setMenuOpen(false)} className="block text-[14px] text-[#7a6650]">{label}</a>
            ))}
            <div className="flex gap-2 pt-2">
              <Link to="/login" className="flex-1 text-center text-[13px] font-semibold border border-[#e8ddd0] rounded-full py-2.5">Sign in</Link>
              <Link to="/register" className="flex-1 text-center text-[13px] font-semibold text-white bg-orange-500 rounded-full py-2.5">Register</Link>
            </div>
          </div>
        )}
      </header>

      {/* ── HERO ── */}
      <section id="top" className="relative overflow-hidden px-6 md:px-10">
        <div className="absolute -top-24 -right-24 w-[420px] h-[420px] rounded-full bg-orange-400 opacity-[0.12] blur-[110px] pointer-events-none" />
        <div className="max-w-6xl mx-auto grid lg:grid-cols-[1.25fr_1fr] gap-12 items-center py-16 md:py-24">
          <div>
            <p className="text-[11px] uppercase tracking-[0.25em] text-orange-600 font-bold mb-4">{COLLEGE.trust}</p>
            <h1 className="text-[40px] md:text-[56px] font-serif leading-[1.05] mb-5">
              The library of<br />
              <span className="italic text-orange-600">Panchavati College</span>
            </h1>
            <p className="text-[15px] text-[#7a6650] leading-relaxed max-w-lg mb-8">
              {COLLEGE.name}. Search the catalogue, keep track of the books you borrow,
              and check in with a quick QR scan at the library door.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/register" className="group inline-flex items-center gap-2 bg-[#1a1612] hover:bg-black text-white text-[12px] uppercase tracking-[0.18em] font-bold px-7 py-4 rounded-full">
                Create student account <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
              <Link to="/login" className="inline-flex items-center gap-2 border border-[#d9cbb8] hover:border-[#2d1f0e] text-[12px] uppercase tracking-[0.18em] font-bold px-7 py-4 rounded-full">
                Sign in
              </Link>
            </div>
          </div>
          <div id="hours" className="scroll-mt-24">
            <HoursCard data={hours} />
          </div>
        </div>

        {/* Collection stats */}
        <div className="max-w-6xl mx-auto pb-14">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-px bg-[#e8ddd0] rounded-2xl overflow-hidden border border-[#e8ddd0]">
            {STATS.map((s) => (
              <div key={s.label} className="bg-white px-6 py-5">
                <p className="text-[28px] font-serif text-[#2d1f0e]">{s.value}</p>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#a89070] font-bold">{s.label}</p>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#c4a882] mt-2">Collection figures as on 25 November 2023. Plus DELNET e-resources.</p>
        </div>
      </section>

      {/* ── ABOUT + SERVICES ── */}
      <section id="about" className="scroll-mt-16 py-20 px-6 md:px-10 bg-white">
        <div className="max-w-6xl mx-auto">
          <SectionTitle
            eyebrow="About the library"
            title="A place to read, research and prepare"
            desc="Started in 2007–08, the library serves the college's science and management students with books, journals, e-resources and a large reading hall."
          />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
            {SERVICES.map(({ icon, title, desc }) => {
              const Icon = icon;
              return (
              <div key={title} className="rounded-2xl border border-[#f0e6d8] bg-[#fdfbf7] p-5 hover:border-orange-200 hover:shadow-md transition-all">
                <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5 text-orange-500" />
                </div>
                <h3 className="font-serif text-[17px] mb-1.5">{title}</h3>
                <p className="text-[13px] text-[#7a6650] leading-relaxed">{desc}</p>
              </div>
              );
            })}
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-4">
            {FACILITIES.map(({ icon, text }) => {
              const Icon = icon;
              return (
              <div key={text} className="flex items-start gap-3">
                <Icon className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" />
                <span className="text-[14px] text-[#5c4a36]">{text}</span>
              </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── QR CHECK-IN ── */}
      <section id="check-in" className="scroll-mt-16 py-20 px-6 md:px-10 bg-[#1a1612] text-white relative overflow-hidden">
        <div className="absolute bottom-[-120px] left-[-80px] w-[420px] h-[420px] rounded-full bg-orange-600 opacity-[0.15] blur-[120px] pointer-events-none" />
        <div className="max-w-6xl mx-auto relative">
          <div className="max-w-2xl mb-12">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-px bg-orange-500" />
              <span className="text-[10px] uppercase tracking-[0.3em] text-orange-400 font-bold">QR check-in</span>
            </div>
            <h2 className="text-[32px] md:text-[38px] font-serif leading-tight">Scan in, scan out</h2>
            <p className="text-[15px] text-gray-400 mt-3 leading-relaxed">Your library visits are recorded with the QR code on the library door. No register, no queue.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {[
              { icon: ScanLine, step: "01", title: "Scan at the door", desc: "Open your phone camera, or the Library Check-in page in the app, and scan the QR code on the door." },
              { icon: LogIn, step: "02", title: "You are checked in", desc: "Sign in if asked. Your check-in time is saved and the library can see you are inside." },
              { icon: LogOut, step: "03", title: "Scan again to leave", desc: "Scan the same code when you leave. Forgot? You are checked out automatically at closing time." },
            ].map(({ icon, step, title, desc }) => {
              const Icon = icon;
              return (
              <div key={step} className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <div className="flex items-center justify-between mb-5">
                  <div className="w-11 h-11 rounded-xl bg-orange-500 flex items-center justify-center"><Icon className="w-5 h-5" /></div>
                  <span className="font-serif text-[28px] text-white/15">{step}</span>
                </div>
                <h3 className="font-serif text-[19px] mb-2">{title}</h3>
                <p className="text-[13px] text-gray-400 leading-relaxed">{desc}</p>
              </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── RULES + FAQ ── */}
      <section id="rules" className="scroll-mt-16 py-20 px-6 md:px-10 bg-[#faf6f0]">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-12">
          <div>
            <SectionTitle eyebrow="Library rules" title="Borrowing and fines" />
            <ol className="space-y-3 -mt-4">
              {RULES.map((r, i) => (
                <li key={r} className="flex gap-4 rounded-xl bg-white border border-[#f0e6d8] px-5 py-4">
                  <span className="font-serif text-orange-500 text-[15px] w-5 shrink-0">{i + 1}</span>
                  <span className="text-[14px] text-[#5c4a36]">{r}</span>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <SectionTitle eyebrow="Questions" title="Good to know" />
            <div className="space-y-3 -mt-4">
              {FAQS.map((f, i) => (
                <div key={f.q} className="rounded-xl bg-white border border-[#f0e6d8] overflow-hidden">
                  <button
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left"
                    aria-expanded={openFaq === i}
                  >
                    <span className="text-[14px] font-semibold text-[#2d1f0e]">{f.q}</span>
                    <ChevronDown className={`w-4 h-4 text-[#a89070] shrink-0 transition-transform ${openFaq === i ? "rotate-180" : ""}`} />
                  </button>
                  {openFaq === i && <p className="px-5 pb-4 text-[13px] text-[#7a6650] leading-relaxed">{f.a}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── CONTACT / FOOTER ── */}
      <footer id="contact" className="scroll-mt-16 bg-[#0d0d0d] text-gray-400">
        <div className="max-w-6xl mx-auto px-6 md:px-10 py-16 grid md:grid-cols-3 gap-10">
          <div>
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center"><BookOpen className="w-4 h-4 text-white" /></div>
              <span className="font-serif text-[18px] text-white">PCMCS Library</span>
            </div>
            <p className="text-[13px] leading-relaxed">
              {COLLEGE.trust}<br />{COLLEGE.name}<br />{COLLEGE.affiliation}
            </p>
            <div className="flex flex-wrap gap-3 mt-6">
              {SOCIAL_ICONS.map((icon) => <SocialIcon key={icon.label} {...icon} />)}
            </div>
          </div>
          <div>
            <h4 className="text-[10px] uppercase tracking-[0.25em] font-bold text-gray-500 mb-5">Contact</h4>
            <ul className="space-y-4 text-[13px]">
              <li className="flex items-start gap-3"><UserRound className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" /><span>Librarian: {COLLEGE.librarian}</span></li>
              <li className="flex items-start gap-3"><Phone className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" /><a href="tel:02532628273" className="hover:text-white">College office: {COLLEGE.phone}</a></li>
              <li className="flex items-start gap-3"><MapPin className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" /><span>{COLLEGE.address}</span></li>
              <li className="flex items-start gap-3"><Globe className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" /><a href={COLLEGE.website} target="_blank" rel="noopener noreferrer" className="hover:text-white">College website</a></li>
            </ul>
          </div>
          <div>
            <h4 className="text-[10px] uppercase tracking-[0.25em] font-bold text-gray-500 mb-5">Library hours</h4>
            {hours ? (
              <ul className="space-y-2 text-[13px]">
                <li className="flex justify-between"><span>Monday to Friday</span><span className="text-white">{hoursText(hours.status.schedule[1])}</span></li>
                <li className="flex justify-between"><span>Saturday</span><span className="text-white">{hoursText(hours.status.schedule[6])}</span></li>
                <li className="flex justify-between"><span>Sunday and holidays</span><span className="text-red-400">Closed</span></li>
              </ul>
            ) : (
              <p className="text-[13px]">Monday to Saturday. Closed on Sundays and holidays.</p>
            )}
            <div className="flex gap-2 mt-6">
              <Link to="/login" className="flex-1 text-center text-[12px] font-semibold border border-white/15 hover:border-white/40 text-white rounded-full py-2.5">Sign in</Link>
              <Link to="/register" className="flex-1 text-center text-[12px] font-semibold bg-orange-500 hover:bg-orange-600 text-white rounded-full py-2.5">Register</Link>
            </div>
          </div>
        </div>
        <div className="border-t border-white/[0.06] px-6 md:px-10 py-5">
          <p className="max-w-6xl mx-auto text-[11px] text-gray-600 uppercase tracking-widest">© {new Date().getFullYear()} PCMCS Library · {COLLEGE.name}</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
