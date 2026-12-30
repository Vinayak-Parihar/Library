import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, Menu, X, Phone, MapPin, Globe, DoorOpen, DoorClosed, ScanLine, LogIn, LogOut,
  Clock, Library, Newspaper, MonitorSmartphone, Search, BookCopy, Repeat, Sparkles, FileQuestion,
  Wifi, IdCard, HandHeart, ShieldCheck, Armchair, UserRound, ChevronDown, CalendarOff,
} from "lucide-react";
import { fetchPublicStatus, hoursText, formatDate, groupHours, dayRange, to12h } from "../api/library";
import Brand, { CollegeLogo } from "../components/Brand";
import HoursRow from "../components/HoursRow";
import ShinyText from "../components/reactbits/ShinyText";
import SpotlightCard from "../components/reactbits/SpotlightCard";
import { COLLEGE_NAME } from "../constants/college";

// Facts below come from the college website (library page, collection table as on 25 Nov 2023).
// Opening hours come from the server so they always match QR check-in.
const COLLEGE = {
  trust: "Mahatma Gandhi Vidyamandir's",
  name: COLLEGE_NAME,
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
  { q: "How do I get an account?", a: "The library creates your account. Ask at the library counter. You will then get an email with a link to set your own password." },
  { q: "What if I forget to check out?", a: "You are checked out automatically when the library closes. Please still scan when you leave so your time is recorded correctly." },
  { q: "Where can I see my due dates and fines?", a: "Sign in and open My Records. It lists the books you have, their due dates and any fine." },
  { q: "I lost my ID card or a book. What now?", a: "Tell the library staff at the counter. A duplicate ID card costs ₹50, and a lost book is charged at 1.5 times its price." },
];

// Footer social links. Only icons with a real address are listed: add the college's
// Facebook, Instagram, LinkedIn, X or YouTube here once their addresses are known.
const SOCIAL_LINKS = [
  {
    label: "GitHub",
    href: "https://github.com/Vinayak-Parihar",
    path: "M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22",
  },
];

const SocialIcon = ({ label, href, path }) => (
  <a
    href={href}
    aria-label={`${label} (opens in a new tab)`}
    title={label}
    target="_blank"
    rel="noopener noreferrer"
    className="hit-44 group flex h-8 w-8 items-center justify-center rounded-full bg-white/5 transition-colors duration-200 hover:bg-orange-500"
  >
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5 text-gray-400 group-hover:text-white"
    >
      <path d={path} />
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
    return <div className="h-64 rounded-3xl bg-white/60 border border-line animate-pulse" />;
  }
  const { status, holidays } = data;
  return (
    <div className="rounded-3xl bg-white border border-line shadow-xl shadow-orange-900/5 p-7">
      <div className="flex items-center justify-between mb-5">
        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[12px] font-semibold ${status.open ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"}`}>
          {status.open ? <DoorOpen className="w-3.5 h-3.5" /> : <DoorClosed className="w-3.5 h-3.5" />}
          {status.open ? "Open now" : "Closed now"}
        </div>
        <Clock className="w-5 h-5 text-ink-soft" />
      </div>
      <p className="text-[13px] text-ink-soft mb-1">Today</p>
      <p className="text-[22px] text-ink font-serif mb-5">
        {status.holiday ? `Holiday: ${status.holiday.reason}` : status.closedEarly ? `Closed early, at ${to12h(status.closedEarly)}` : status.hours ? hoursText(status.hours) : "Closed"}
      </p>
      <ul className="space-y-1.5 text-[14px]">
        {[1, 2, 3, 4, 5, 6, 0].map((d) => (
          <HoursRow key={d} day={d} hours={status.schedule[d]} weight="font-medium" />
        ))}
      </ul>
      {!compact && holidays.length > 0 && (
        <div className="mt-5 pt-4 border-t border-line-soft">
          <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] font-semibold text-ink-soft mb-2">
            <CalendarOff className="w-3 h-3" /> Upcoming holidays
          </p>
          <ul className="space-y-1 text-[13px]">
            {holidays.map((h) => (
              <li key={h.id} className="flex justify-between gap-3">
                <span className="text-ink">{formatDate(h.date)}</span>
                <span className="text-ink-soft text-right">{h.reason}</span>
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
      <span className="text-[11px] uppercase tracking-[0.14em] text-orange-700 font-semibold">{eyebrow}</span>
    </div>
    <h2 className="text-[length:var(--fs-section)] font-serif text-ink leading-tight">{title}</h2>
    {desc && <p className="text-[15px] text-ink-soft mt-3 leading-relaxed">{desc}</p>}
  </div>
);

const LandingPage = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);
  const [hours, setHours] = useState(null);
  const menuButton = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  useEffect(() => {
    fetchPublicStatus()
      .then(setHours)
      .catch(() => setHours(null));
  }, []);

  return (
    <div className="min-h-screen bg-cream text-ink" style={{ fontFamily: "var(--font-sans)" }}>
      {/* ── TOP BAR ── */}
      <aside aria-label="College details" className="bg-dark text-[12px] text-gray-400 px-6 md:px-10 py-2">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <span>{COLLEGE.trust} · {COLLEGE.affiliation} · {COLLEGE.naac}</span>
          <a href="tel:02532628273" className="inline-flex items-center gap-1.5 hover:text-white"><Phone className="w-3 h-3" /> {COLLEGE.phone}</a>
        </div>
      </aside>

      {/* ── NAVBAR ── */}
      <header className="sticky top-0 z-50 bg-cream/90 backdrop-blur border-b border-line">
        <div className="max-w-6xl mx-auto px-6 md:px-10 h-[72px] flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5">
            <CollegeLogo size={46} />
            <div className="leading-tight max-w-[230px] sm:max-w-[320px] lg:max-w-[260px] xl:max-w-[320px]">
              <p className="font-serif text-[13px] sm:text-[14px] font-semibold">{COLLEGE.name}</p>
              <p className="text-[11px] uppercase tracking-[0.14em] text-ink-soft mt-0.5">Library · Panchavati, Nashik</p>
            </div>
          </a>
          <nav aria-label="Sections" className="hidden lg:flex items-center gap-6">
            {NAV.map(([label, href]) => (
              <a key={href} href={href} className="text-[14px] text-ink-soft hover:text-orange-700 transition-colors">{label}</a>
            ))}
          </nav>
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <Link to="/login" className="btn btn-outline">Sign in</Link>
          </div>
          <button
            ref={menuButton}
            type="button"
            className="btn btn-ghost btn-icon shrink-0 lg:hidden"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Menu"
            aria-expanded={menuOpen}
            aria-controls="landing-menu"
          >
            {menuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
        {menuOpen && (
          <nav id="landing-menu" aria-label="Sections" className="lg:hidden border-t border-line px-6 py-4 bg-cream">
            {NAV.map(([label, href]) => (
              <a key={href} href={href} onClick={() => setMenuOpen(false)} className="flex min-h-11 items-center text-[14px] text-ink-soft">{label}</a>
            ))}
            <div className="flex gap-2 pt-2">
              <Link to="/login" className="btn btn-outline btn-block">Sign in</Link>
            </div>
          </nav>
        )}
      </header>

      <main>
      {/* ── HERO ── */}
      <section id="top" className="relative overflow-hidden px-6 md:px-10">
        <div className="absolute -top-24 -right-24 w-[420px] h-[420px] rounded-full bg-orange-400 opacity-[0.12] blur-[110px] pointer-events-none" />
        <div className="max-w-6xl mx-auto grid lg:grid-cols-[1.25fr_1fr] gap-12 items-center py-16 md:py-24">
          <div>
            {/* The shine is darker than the text, so the words stay readable while it passes.
                Windows high contrast mode needs the plain text colour back. */}
            <p className="text-[11px] uppercase tracking-[0.14em] font-semibold mb-4">
              <ShinyText
                text={COLLEGE.trust}
                color="#c2410c"
                shineColor="#431407"
                speed={2}
                delay={3}
                className="forced-colors:[-webkit-text-fill-color:currentColor]"
              />
            </p>
            <h1 className="text-[length:var(--fs-display)] font-serif leading-[1.12] mb-5">
              The library of<br />
              <span className="italic text-orange-700">{COLLEGE.name}</span>
            </h1>
            <p className="text-[15px] text-ink-soft leading-relaxed max-w-lg mb-8">
              Search the catalogue, keep track of the books you borrow,
              and check in with a quick QR scan at the library door.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/login" className="group btn btn-primary btn-lg">
                Sign in <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div id="hours" className="scroll-mt-24">
            <HoursCard data={hours} />
          </div>
        </div>

        {/* Collection stats */}
        <div className="max-w-6xl mx-auto pb-14">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-px bg-line rounded-2xl overflow-hidden border border-line">
            {STATS.map((s) => (
              <div key={s.label} className="bg-white px-4 py-5 text-center md:px-5 md:text-left max-md:last:col-span-2">
                <p className="text-[28px] font-serif text-ink">{s.value}</p>
                <p className="text-[11px] uppercase tracking-[0.14em] text-ink-soft font-semibold">{s.label}</p>
              </div>
            ))}
          </div>
          <p className="text-[12px] text-ink-soft mt-2">Collection figures as on 25 November 2023. Plus DELNET e-resources.</p>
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
              // The light is kept faint so the grey text on it stays easy to read
              <SpotlightCard
                key={title}
                theme="light"
                className="!rounded-2xl !p-5"
                style={{
                  "--spotlight-card-surface": "#fdfbf7",
                  "--spotlight-card-border": "var(--color-line-soft)",
                  "--spotlight-card-shadow": "none",
                }}
                spotlightColor="#f97316"
                intensity={0.4}
                borderGlow={1}
                proximity={0}
                flare={false}
              >
                <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5 text-orange-700" />
                </div>
                <h3 className="font-serif text-[length:var(--fs-h3)] mb-1.5">{title}</h3>
                <p className="text-[14px] text-ink-soft leading-relaxed">{desc}</p>
              </SpotlightCard>
              );
            })}
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-4">
            {FACILITIES.map(({ icon, text }) => {
              const Icon = icon;
              return (
              <div key={text} className="flex items-start gap-3">
                <Icon className="w-4 h-4 text-orange-700 mt-0.5 shrink-0" />
                <span className="text-[14px] text-[#5c4a36]">{text}</span>
              </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── QR CHECK-IN ── */}
      <section id="check-in" className="scroll-mt-16 py-20 px-6 md:px-10 bg-dark text-white relative overflow-hidden">
        <div className="absolute bottom-[-120px] left-[-80px] w-[420px] h-[420px] rounded-full bg-orange-600 opacity-[0.15] blur-[120px] pointer-events-none" />
        <div className="max-w-6xl mx-auto relative">
          <div className="max-w-2xl mb-12">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-px bg-orange-500" />
              <span className="text-[11px] uppercase tracking-[0.14em] text-orange-400 font-semibold">QR check-in</span>
            </div>
            <h2 className="text-[length:var(--fs-section)] font-serif leading-tight">Scan in, scan out</h2>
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
                  <span className="font-serif text-[28px] text-white/40">{step}</span>
                </div>
                <h3 className="font-serif text-[length:var(--fs-h3)] mb-2">{title}</h3>
                <p className="text-[14px] text-gray-400 leading-relaxed">{desc}</p>
              </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── RULES + FAQ ── */}
      <section id="rules" className="scroll-mt-16 py-20 px-6 md:px-10 bg-cream">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-12">
          <div>
            <SectionTitle eyebrow="Library rules" title="Borrowing and fines" />
            <ol className="space-y-3 -mt-4">
              {RULES.map((r, i) => (
                <li key={r} className="flex gap-4 rounded-xl bg-white border border-line-soft px-5 py-4">
                  <span className="font-serif text-orange-700 text-[15px] w-5 shrink-0">{i + 1}</span>
                  <span className="text-[14px] text-[#5c4a36]">{r}</span>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <SectionTitle eyebrow="Questions" title="Good to know" />
            <div className="space-y-3 -mt-4">
              {FAQS.map((f, i) => (
                <div key={f.q} className="rounded-xl bg-white border border-line-soft overflow-hidden">
                  <button
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left"
                    type="button"
                    aria-expanded={openFaq === i}
                    aria-controls={openFaq === i ? `faq-${i}` : undefined}
                  >
                    <span className="text-[14px] font-medium text-ink">{f.q}</span>
                    <ChevronDown className={`w-4 h-4 text-ink-soft shrink-0 transition-transform ${openFaq === i ? "rotate-180" : ""}`} />
                  </button>
                  {openFaq === i && <p id={`faq-${i}`} className="px-5 pb-4 text-[14px] text-ink-soft leading-relaxed">{f.a}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      </main>

      {/* ── CONTACT / FOOTER ── */}
      <footer id="contact" className="scroll-mt-16 bg-[#0d0d0d] text-gray-400">
        <div className="max-w-6xl mx-auto px-6 md:px-10 py-16 grid md:grid-cols-3 gap-10">
          <div>
            <div className="mb-4 font-serif">
              <Brand dark />
            </div>
            <p className="text-[14px] leading-relaxed">
              {COLLEGE.trust}<br />{COLLEGE.affiliation}
            </p>
            <div className="flex flex-wrap gap-3 mt-6">
              {SOCIAL_LINKS.map((icon) => <SocialIcon key={icon.label} {...icon} />)}
            </div>
          </div>
          <div>
            <h3 className="text-[11px] uppercase tracking-[0.14em] font-semibold text-gray-400 mb-5">Contact</h3>
            <ul className="space-y-4 text-[14px]">
              <li className="flex items-start gap-3"><UserRound className="w-4 h-4 text-orange-700 mt-0.5 shrink-0" /><span>Librarian: {COLLEGE.librarian}</span></li>
              <li className="flex items-start gap-3"><Phone className="w-4 h-4 text-orange-700 mt-0.5 shrink-0" /><a href="tel:02532628273" className="hover:text-white">College office: {COLLEGE.phone}</a></li>
              <li className="flex items-start gap-3"><MapPin className="w-4 h-4 text-orange-700 mt-0.5 shrink-0" /><span>{COLLEGE.address}</span></li>
              <li className="flex items-start gap-3"><Globe className="w-4 h-4 text-orange-700 mt-0.5 shrink-0" /><a href={COLLEGE.website} target="_blank" rel="noopener noreferrer" className="hover:text-white">College website</a></li>
            </ul>
          </div>
          <div>
            <h3 className="text-[11px] uppercase tracking-[0.14em] font-semibold text-gray-400 mb-5">Library hours</h3>
            {hours ? (
              <ul className="space-y-2 text-[14px]">
                {groupHours(hours.status.schedule).map((group) => (
                  <li key={group.from} className="flex justify-between gap-3">
                    <span>{dayRange(group)}</span>
                    <span className={group.text ? "text-white text-right" : "text-red-400"}>{group.text ?? "Closed"}</span>
                  </li>
                ))}
                <li className="flex justify-between"><span>Holidays</span><span className="text-red-400">Closed</span></li>
              </ul>
            ) : (
              <p className="text-[14px]">Closed on holidays.</p>
            )}
            <div className="flex gap-2 mt-6">
              <Link to="/login" className="btn btn-on-dark btn-block">Sign in</Link>
            </div>
          </div>
        </div>
        <div className="border-t border-white/[0.06] px-6 md:px-10 py-5">
          <p className="max-w-6xl mx-auto text-[11px] text-gray-400 uppercase tracking-[0.1em]">© {new Date().getFullYear()} {COLLEGE.name}</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
