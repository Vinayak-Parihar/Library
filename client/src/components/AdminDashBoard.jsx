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
  RotateCcw, TrendingUp, Sparkles, Clock, CheckCircle2, XCircle,
} from "lucide-react";
import { COLLEGE_NAME } from "../constants/college";
import { fetchProfileRequestCounts } from "../api/students";
import CloseLibraryButton from "./CloseLibraryButton";
import LibraryToday from "./LibraryToday";
import { errorMessage, fetchVisits } from "../api/library";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, LineElement, PointElement, ArcElement);

const C = {
  bg: "#faf6f0",
  bgDeep: "#f5ede0",
  bgCard: "#ffffff",
  border: "#e8ddd0",
  orange: "#f97316",
  orangeDeep: "#ea580c",
  orangeFaint: "rgba(249,115,22,0.08)",
  textPrimary: "#2d1f0e",
  textMuted: "#a89070",
  textFaint: "#c4a882",
  dark: "#1a1612",
  green: "#22c55e",
};

// Changes students have asked for, one card per state
const REQUEST_BOXES = [
  { status: "pending",  label: "Pending Requests",  Icon: Clock,        color: "#ea580c", tint: "#fff7ed" },
  { status: "approved", label: "Approved Requests", Icon: CheckCircle2, color: "#16a34a", tint: "#f0fdf4" },
  { status: "rejected", label: "Rejected Requests", Icon: XCircle,      color: "#dc2626", tint: "#fef2f2" },
];

const AdminDashboard = ({ onOpenRequests, onOpenVisits }) => {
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
      iconColor: "#6366f1", iconStyle: { background: "#eef2ff" }, bar: "#6366f1", fill: Math.min(totalUsers * 2, 100) },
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
    borderRadius: 16,
    padding: "20px 22px",
    boxShadow: "0 2px 16px rgba(0,0,0,0.04)",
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
        bodyColor: C.textFaint,
        padding: 10,
        cornerRadius: 8,
        titleFont: { family: "Georgia, serif", size: 12 },
        bodyFont: { family: "system-ui, sans-serif", size: 11 },
      },
    },
    cutout: "62%",
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        background: C.bg,
        padding: "28px 28px 40px",
        fontFamily: "system-ui, sans-serif",
        boxSizing: "border-box",
      }}
    >
      {/* ── Page header ── */}
      <div
        style={{
          marginBottom: 28,
          opacity: mounted ? 1 : 0,
          transform: mounted ? "translateY(0)" : "translateY(-10px)",
          transition: "opacity 0.4s ease, transform 0.4s ease",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <p style={{ fontSize: 9, fontWeight: 800, letterSpacing: "0.28em", textTransform: "uppercase", color: C.orange, margin: 0, marginBottom: 6 }}>
            Admin Panel
          </p>
          <h1 style={{ fontSize: 22, fontWeight: 900, color: C.textPrimary, fontFamily: "Georgia, serif", margin: 0, letterSpacing: "-0.02em" }}>
            Dashboard Overview
          </h1>
          <p style={{ fontSize: 11, color: C.textMuted, margin: "5px 0 0", letterSpacing: "0.02em" }}>
            Monitor your library system at a glance
          </p>
        </div>

        <CloseLibraryButton data={today} reload={loadToday} />
      </div>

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
                <span style={{ width: 40, height: 40, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, ...stat.iconStyle }}>
                  <stat.Icon size={16} color={stat.iconColor} />
                </span>
                <span style={{ fontSize: 8, fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase", color: C.textFaint }}>{stat.tag}</span>
              </span>
              <span style={{ display: "block", fontSize: 36, fontWeight: 900, color: C.textPrimary, margin: "14px 0 2px", fontFamily: "Georgia, serif", letterSpacing: "-0.04em", lineHeight: 1 }}>
                {stat.value}
              </span>
              <span style={{ display: "block", fontSize: 11, color: C.textMuted, fontWeight: 600 }}>{stat.label}</span>
              <span style={{ display: "block", marginTop: 14, height: 3, background: C.bgDeep, borderRadius: 4, overflow: "hidden" }}>
                <span style={{ display: "block", height: "100%", width: `${stat.fill}%`, background: stat.bar, borderRadius: 4, transition: "width 1s ease" }} />
              </span>
            </Card>
          );
        })}
      </div>

      <LibraryToday data={today} reload={loadToday} onOpenVisits={onOpenVisits} />

      {/* ── Main content row ── */}
      {/* Stacked on phones; the chart drops to its own line until there is room for three */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-[1fr_1fr_300px] gap-4 items-start">

        {/* ── Quote card ── */}
        <div
          style={{
            ...cardStyle(260),
            background: C.dark,
            position: "relative",
            overflow: "hidden",
            minHeight: 180,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ position: "absolute", top: -40, right: -40, width: 140, height: 140, borderRadius: "50%", background: "rgba(249,115,22,0.1)" }} />
          <div style={{ position: "absolute", bottom: -20, left: -20, width: 80, height: 80, borderRadius: "50%", background: "rgba(249,115,22,0.06)" }} />
          <div style={{ position: "relative" }}>
            <span style={{ fontSize: 48, lineHeight: 0.8, color: C.orange, fontFamily: "Georgia, serif", display: "block", marginBottom: 10, opacity: 0.6 }}>"</span>
            <p style={{ fontSize: 15, fontWeight: 700, color: "#fff", fontFamily: "Georgia, serif", margin: 0, lineHeight: 1.6, letterSpacing: "-0.01em" }}>
              Embarking on the journey of reading fosters personal growth, nurturing a path towards excellence.
            </p>
          </div>
          <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 20 }}>
            <p style={{ fontSize: 10, color: C.orange, fontWeight: 700, margin: 0, letterSpacing: "0.08em" }}>— {COLLEGE_NAME}</p>
            <div style={{ padding: "4px 10px", background: "rgba(249,115,22,0.15)", border: "1px solid rgba(249,115,22,0.2)", borderRadius: 6 }}>
              <Sparkles size={11} color={C.orange} />
            </div>
          </div>
        </div>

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
                width: 44, height: 44, borderRadius: 12, background: C.dark,
                display: "flex", alignItems: "center", justifyContent: "center",
                marginBottom: 14, boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
              }}
            >
              <BookOpen size={18} color="#fff" />
            </div>
            <p style={{ fontSize: 8, fontWeight: 800, letterSpacing: "0.25em", textTransform: "uppercase", color: C.orange, margin: "0 0 6px" }}>
              Circulation
            </p>
            <p style={{ fontSize: 16, fontWeight: 800, color: C.textPrimary, margin: 0, fontFamily: "Georgia, serif" }}>Borrow Activity</p>
            <p style={{ fontSize: 11, color: C.textMuted, margin: "6px 0 0" }}>Track what's checked out vs returned</p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 16 }}>
            <div style={{ background: C.dark, borderRadius: 12, padding: "12px 14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 6 }}>
                <BookOpen size={10} color="#888" />
                <p style={{ fontSize: 8, fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase", color: "#888", margin: 0 }}>Out</p>
              </div>
              <p style={{ fontSize: 22, fontWeight: 900, color: "#fff", margin: 0, fontFamily: "Georgia, serif" }}>{totalBorrowed}</p>
            </div>
            <div style={{ background: "#fff7ed", borderRadius: 12, padding: "12px 14px", border: `1px solid rgba(249,115,22,0.15)` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 6 }}>
                <RotateCcw size={10} color={C.orange} />
                <p style={{ fontSize: 8, fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase", color: C.orange, margin: 0 }}>Back</p>
              </div>
              <p style={{ fontSize: 22, fontWeight: 900, color: C.orange, margin: 0, fontFamily: "Georgia, serif" }}>{totalReturned}</p>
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
            <p style={{ fontSize: 9, fontWeight: 800, letterSpacing: "0.25em", textTransform: "uppercase", color: C.textFaint, margin: 0 }}>Analytics</p>
            <p style={{ fontSize: 14, fontWeight: 800, color: C.textPrimary, margin: "4px 0 0", fontFamily: "Georgia, serif" }}>User Distribution</p>
          </div>

          <div style={{ width: 160, height: 160, position: "relative", flexShrink: 0 }}>
            <Pie data={pieData} options={pieOptions} />
            {totalMembers > 0 && (
              <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
                <p style={{ fontSize: 22, fontWeight: 900, color: C.textPrimary, margin: 0, fontFamily: "Georgia, serif", lineHeight: 1 }}>{adminPct}%</p>
                <p style={{ fontSize: 8, color: C.textMuted, margin: "3px 0 0", letterSpacing: "0.1em" }}>admins</p>
              </div>
            )}
            {totalMembers === 0 && (
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
                <p style={{ fontSize: 9, color: C.textFaint, textAlign: "center" }}>No data yet</p>
              </div>
            )}
          </div>

          <div style={{ width: "100%", marginTop: 18, display: "flex", flexDirection: "column", gap: 8 }}>
            {[
              { label: "Regular Users",        count: totalUsers,    color: C.dark },
              { label: "Admins",               count: totalAdmin,    color: C.orange },
              { label: "Books in Circulation", count: totalBorrowed, color: "#6366f1" },
              { label: "Books Returned",       count: totalReturned, color: C.green },
            ].map(({ label, count, color }) => (
              <div
                key={label}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  padding: "8px 12px", background: C.bgDeep, borderRadius: 10, border: `1px solid ${C.border}`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: color, flexShrink: 0 }} />
                  <span style={{ fontSize: 11, color: C.textMuted, fontWeight: 600 }}>{label}</span>
                </div>
                <span style={{ fontSize: 13, fontWeight: 800, color: C.textPrimary, fontFamily: "Georgia, serif" }}>{count}</span>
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
    </main>
  );
};

export default AdminDashboard;