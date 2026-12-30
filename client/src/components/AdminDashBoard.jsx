import React, { useCallback, useEffect, useState } from "react";
import { Pie } from "react-chartjs-2";
import toast from "react-hot-toast";
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  Title, Tooltip, Legend, LineElement, PointElement, ArcElement,
} from "chart.js";
import { useSelector, useDispatch } from "react-redux";
import { fetchAllBorrows } from "../store/slices/borrowSlice";
import { getUsers } from "../store/slices/userSlice";
import {
  Users, BookOpen, ShieldCheck, BookMarked,
  RotateCcw, TrendingUp, Clock, CheckCircle2, XCircle,
} from "lucide-react";
import { fetchProfileRequestCounts } from "../api/students";
import CloseLibraryButton from "./CloseLibraryButton";
import LibraryToday from "./LibraryToday";
import { errorMessage, fetchVisits } from "../api/library";

import PageHeader from "./ui/PageHeader";
import { C } from "../constants/theme";
import Button from "./ui/Button";
import EmptyState from "./ui/EmptyState";
ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, LineElement, PointElement, ArcElement);
ChartJS.defaults.font.family = 'Figtree, system-ui, sans-serif';

// Changes students have asked for, one card per state
const REQUEST_BOXES = [
  { status: "pending",  label: "Pending Requests",  Icon: Clock,        color: C.orangeText, tint: C.brandTint },
  { status: "approved", label: "Approved Requests", Icon: CheckCircle2, color: "#16a34a", tint: C.successTint },
  { status: "rejected", label: "Rejected Requests", Icon: XCircle,      color: C.red, tint: C.dangerTint },
];

const AdminDashboard = ({ onOpenRequests, onOpenVisits, onNavigate }) => {
  const dispatch = useDispatch();
  const { allUsers = [] } = useSelector((state) => state.users);
  const { books = [] } = useSelector((state) => state.books);
  const { allBorrows = [] } = useSelector((state) => state.borrow);
  const [mounted, setMounted] = useState(false);
  const [requestCounts, setRequestCounts] = useState(null); // null until loaded

  useEffect(() => {
    fetchProfileRequestCounts()
      .then((data) => setRequestCounts(data.counts))
      .catch(() => {}); // the boxes keep showing a dash
  }, []);

  // Today's visits, for the button at the top and the "Library today" section
  const [today, setToday] = useState(null);
  const loadToday = useCallback(
    () =>
      fetchVisits()
        .then((data) => {
          setToday(data);
          return data;
        })
        .catch((e) => {
          toast.error(errorMessage(e, "Could not load today's library visits"), { id: "library-today" });
          return null;
        }),
    []
  );

  useEffect(() => {
    loadToday();
    const timer = setInterval(loadToday, 30000); // students come and go while this is open
    return () => clearInterval(timer);
  }, [loadToday]);

  useEffect(() => {
    dispatch(fetchAllBorrows());
    dispatch(getUsers());
    setTimeout(() => setMounted(true), 60);
  }, [dispatch]);

  const totalUsers    = allUsers.filter((u) => u.role === "user").length;
  const totalAdmin    = allUsers.filter((u) => u.role === "admin").length;
  const totalBooks    = books.length;
  const totalBorrowed = allBorrows.filter((b) => !b.returned).length;
  const totalReturned = allBorrows.filter((b) => b.returned).length;
  const totalMembers  = totalUsers + totalAdmin;
  const adminPct      = totalMembers > 0 ? Math.round((totalAdmin / totalMembers) * 100) : 0;

  const allRequests = requestCounts ? requestCounts.pending + requestCounts.approved + requestCounts.rejected : 0;

  // The six cards of the top row; `fill` is the width of the bar, in percent
  const stats = [
    { key: "users", tag: "Members", label: "Total Users", value: totalUsers, Icon: Users,
      iconColor: C.info, iconStyle: { background: C.infoTint }, bar: C.info, fill: Math.min(totalUsers * 2, 100) },
    { key: "admins", tag: "Staff", label: "Total Admins", value: totalAdmin, Icon: ShieldCheck,
      iconColor: "#fff", iconStyle: { background: `linear-gradient(135deg, ${C.orange}, ${C.orangeDeep})`, boxShadow: "0 4px 12px rgba(249,115,22,0.25)" },
      bar: C.orange, fill: Math.min(totalAdmin * 10, 100) },
    { key: "books", tag: "Catalog", label: "Total Books", value: totalBooks, Icon: BookMarked,
      iconColor: C.textPrimary, iconStyle: { background: C.bgDeep, border: `1.5px solid ${C.border}` },
      bar: `linear-gradient(90deg, ${C.dark}, ${C.orange})`, fill: totalBooks > 0 ? 100 : 0 },
    ...REQUEST_BOXES.map(({ status, label, Icon, color, tint }) => ({
      key: status, tag: "Changes", label, value: requestCounts ? requestCounts[status] : "–", Icon,
      iconColor: color, iconStyle: { background: tint }, bar: color,
      fill: allRequests ? (requestCounts[status] / allRequests) * 100 : 0,
      onClick: () => onOpenRequests(status),
    })),
  ];

  const cardStyle = (delay = 0) => ({
    background: C.bgCard,
    border: `1.5px solid ${C.border}`,
    borderRadius: "var(--radius-lg)",
    padding: "20px 22px",
    boxShadow: "var(--shadow-soft)",
    opacity: mounted ? 1 : 0,
    transform: mounted ? "translateY(0)" : "translateY(16px)",
    transition: `opacity 0.5s ease ${delay}ms, transform 0.5s ease ${delay}ms`,
  });

  const pieData = {
    labels: ["Regular Users", "Admins"],
    datasets: [{
      data: totalMembers > 0 ? [totalUsers, totalAdmin] : [1, 0],
      backgroundColor: [C.dark, C.orange],
      borderColor: [C.bgCard, C.bgCard],
      borderWidth: 3,
      hoverOffset: 6,
    }],
  };

  const pieOptions = {
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: C.dark,
        titleColor: "#fff",
        bodyColor: "#fff",
        padding: 10,
        cornerRadius: 8,
        titleFont: { family: "Georgia, Gelasio, serif", size: 13 },
        bodyFont: { family: "Figtree, system-ui, sans-serif", size: 12 },
      },
    },
    cutout: "62%",
  };

  return (
    <div className="page min-h-full bg-cream">
      {/* ── Page header ── */}
      <PageHeader
        title="Dashboard Overview"
        subtitle="Monitor your library system at a glance"
        actions={<CloseLibraryButton data={today} reload={loadToday} />}
      />

      {/* ── Stat cards: one row on wide screens, fewer columns as the screen narrows ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 xl:gap-4 mb-5">
        {stats.map((stat, index) => {
          const Card = stat.onClick ? "button" : "div";
          return (
            <Card
              key={stat.key}
              type={stat.onClick ? "button" : undefined}
              onClick={stat.onClick}
              className={stat.onClick ? "cursor-pointer hover:!border-orange-400" : undefined}
              style={{ ...cardStyle(80 + index * 40), padding: "18px 18px", textAlign: "left", minWidth: 0 }}
            >
              <span style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 6 }}>
                <span style={{ width: 40, height: 40, borderRadius: "var(--radius-md)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, ...stat.iconStyle }}>
                  <stat.Icon size={16} color={stat.iconColor} />
                </span>
                <span style={{ fontSize: "var(--fs-label)", fontWeight: 600, letterSpacing: "var(--tracking-eyebrow)", textTransform: "uppercase", color: C.textFaint }}>{stat.tag}</span>
              </span>
              <span style={{ display: "block", fontSize: 36, fontWeight: 700, color: C.textPrimary, margin: "14px 0 2px", fontFamily: "var(--font-serif)", letterSpacing: "-0.04em", lineHeight: 1 }}>
                {stat.value}
              </span>
              <span style={{ display: "block", fontSize: "var(--fs-caption)", color: C.textMuted, fontWeight: 400 }}>{stat.label}</span>
              <span style={{ display: "block", marginTop: 14, height: 3, background: C.bgDeep, borderRadius: 6, overflow: "hidden" }}>
                <span style={{ display: "block", height: "100%", width: `${stat.fill}%`, background: stat.bar, borderRadius: 6, transition: "width 1s ease" }} />
              </span>
            </Card>
          );
        })}
      </div>

      <LibraryToday data={today} reload={loadToday} onOpenVisits={onOpenVisits} />

      {/* ── Main content row ── */}
      {/* Stacked on phones; the chart drops to its own line until there is room for three */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-[1fr_1fr_300px] gap-4 items-start">

        {/* ── Quick actions: shortcuts to the pages admins use most ── */}
        <section aria-labelledby="quick-actions-title" style={cardStyle(260)}>
          <p className="page-eyebrow !text-ink-soft">Shortcuts</p>
          <h2 id="quick-actions-title" style={{ fontSize: 16, fontWeight: 700, color: C.textPrimary, margin: "0 0 14px", fontFamily: "var(--font-serif)" }}>
            Quick actions
          </h2>
          <div className="grid gap-2.5">
            {[
              { label: "Add or manage books", icon: BookOpen, go: "books" },
              { label: "Add or manage students", icon: Users, go: "users" },
              { label: "Review change requests", icon: Clock, go: "requests" },
              { label: "See who is in the library", icon: TrendingUp, go: "visits" },
            ].map((action) => (
              <Button key={action.go} variant="outline" block className="!justify-start !normal-case !tracking-normal" onClick={() => onNavigate?.(action.go)}>
                <action.icon size={16} aria-hidden="true" />
                {action.label}
              </Button>
            ))}
          </div>
        </section>

        {/* ── Borrow activity card ── */}
        <div
          style={{
            ...cardStyle(320),
            background: C.bgDeep,
            border: `1.5px dashed rgba(249,115,22,0.3)`,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            minHeight: 180,
            overflow: "hidden",
          }}
        >
          <div>
            <div
              style={{
                width: 44, height: 44, borderRadius: "var(--radius-md)", background: C.dark,
                display: "flex", alignItems: "center", justifyContent: "center",
                marginBottom: 14, boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
              }}
            >
              <BookOpen size={18} color="#fff" />
            </div>
            <p style={{ fontSize: "var(--fs-label)", fontWeight: 600, letterSpacing: "var(--tracking-eyebrow)", textTransform: "uppercase", color: "#b93a0a", margin: "0 0 6px" }}>
              Circulation
            </p>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: C.textPrimary, margin: 0, fontFamily: "var(--font-serif)" }}>Borrow Activity</h2>
            <p style={{ fontSize: "var(--fs-caption)", color: C.textMuted, margin: "6px 0 0" }}>Track what's checked out vs returned</p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 16 }}>
            <div style={{ background: C.dark, borderRadius: "var(--radius-md)", padding: "12px 14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 6 }}>
                <BookOpen size={10} color="#888" />
                <p style={{ fontSize: "var(--fs-label)", fontWeight: 600, letterSpacing: "var(--tracking-eyebrow)", textTransform: "uppercase", color: "#888", margin: 0 }}>Out</p>
              </div>
              <p style={{ fontSize: 22, fontWeight: 700, color: "#fff", margin: 0, fontFamily: "var(--font-serif)" }}>{totalBorrowed}</p>
            </div>
            <div style={{ background: C.brandTint, borderRadius: "var(--radius-md)", padding: "12px 14px", border: `1px solid rgba(249,115,22,0.15)` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 6 }}>
                <RotateCcw size={10} color={C.orange} />
                <p style={{ fontSize: "var(--fs-label)", fontWeight: 600, letterSpacing: "var(--tracking-eyebrow)", textTransform: "uppercase", color: C.orangeText, margin: 0 }}>Back</p>
              </div>
              <p style={{ fontSize: 22, fontWeight: 700, color: C.orangeText, margin: 0, fontFamily: "var(--font-serif)" }}>{totalReturned}</p>
            </div>
          </div>
        </div>

        {/* ── Donut chart ── */}
        <div
          className="lg:col-span-2 xl:col-span-1"
          style={{
            ...cardStyle(380),
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <div style={{ width: "100%", marginBottom: 16 }}>
            <p style={{ fontSize: "var(--fs-label)", fontWeight: 600, letterSpacing: "var(--tracking-eyebrow)", textTransform: "uppercase", color: C.textFaint, margin: 0 }}>Analytics</p>
            <h2 style={{ fontSize: "var(--fs-body)", fontWeight: 700, color: C.textPrimary, margin: "4px 0 0", fontFamily: "var(--font-serif)" }}>User Distribution</h2>
          </div>

          {totalUsers > 0 ? (
            <div style={{ width: 160, height: 160, position: "relative", flexShrink: 0 }}>
              {/* The middle figure sits behind the chart, so the hover box is drawn over it */}
              <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
                <p style={{ fontSize: 22, fontWeight: 700, color: C.textPrimary, margin: 0, fontFamily: "var(--font-serif)", lineHeight: 1 }}>{adminPct}%</p>
                <p style={{ fontSize: "var(--fs-caption)", color: C.textMuted, margin: "3px 0 0", letterSpacing: "var(--tracking-label)" }}>admins</p>
              </div>
              <div style={{ position: "relative", width: "100%", height: "100%" }}>
                <Pie data={pieData} options={pieOptions} aria-label={`Chart: ${totalUsers} regular users and ${totalAdmin} admins`} />
              </div>
            </div>
          ) : (
            <EmptyState
              compact
              icon={Users}
              title="No students yet"
              description="The chart appears once students are added."
              action={onNavigate && <Button variant="outline" size="sm" onClick={() => onNavigate("users")}>Add students</Button>}
            />
          )}

          <div style={{ width: "100%", marginTop: 18, display: "flex", flexDirection: "column", gap: 8 }}>
            {[
              { label: "Regular Users",        count: totalUsers,    color: C.dark },
              { label: "Admins",               count: totalAdmin,    color: C.orangeText },
              { label: "Books in Circulation", count: totalBorrowed, color: C.info },
              { label: "Books Returned",       count: totalReturned, color: C.green },
            ].map(({ label, count, color }) => (
              <div
                key={label}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  padding: "8px 12px", background: C.bgDeep, borderRadius: "var(--radius-sm)", border: `1px solid ${C.border}`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: color, flexShrink: 0 }} />
                  <span style={{ fontSize: "var(--fs-caption)", color: C.textMuted, fontWeight: 400 }}>{label}</span>
                </div>
                <span style={{ fontSize: "var(--fs-body)", fontWeight: 500, color: C.textPrimary, fontFamily: "var(--font-serif)" }}>{count}</span>
              </div>
            ))}
          </div>
        </div>

      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(0.8); }
        }
      `}</style>
    </div>
  );
};

export default AdminDashboard;