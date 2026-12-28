import React, { useEffect, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { toast } from "react-hot-toast";
import { getUsers, userSaved } from "../store/slices/userSlice";
import {
  Users as UsersIcon, Shield, User, Search, X, UserPlus,
  Eye, Pencil, Send, UserCheck, UserX, Upload,
} from "lucide-react";
import AddUserPopup from "../popups/AddUserPopup";
import ViewStudentPopup from "../popups/ViewStudentPopup";
import ImportStudentsPopup from "../popups/ImportStudentsPopup";
import { resendInvite, sendInvites, setStudentStatus } from "../api/students";
import { CLASSES, COURSES } from "../constants/studentFields";
import { needsInvite, studentStatus } from "../constants/studentStatus";
import useDebouncedValue from "../hooks/useDebouncedValue";

const C = {
  bg: "#faf6f0",
  bgDeep: "#f5ede0",
  bgCard: "#ffffff",
  border: "#e8ddd0",
  orange: "#f97316",
  orangeDeep: "#ea580c",
  textPrimary: "#2d1f0e",
  textMuted: "#a89070",
  textFaint: "#c4a882",
  dark: "#1a1612",
  green: "#22c55e",
};

const PAGE_SIZE = 50;
const COLUMNS = ["#", "User", "Lib No", "Status", "Course", "Gender", "Role", "Joined", "Books", "Actions"];
const STATUS_COLORS = {
  active: { bg: "#f0fdf4", color: "#15803d", border: "#bbf7d0" },
  pending: { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" },
  deactivated: { bg: "#fef2f2", color: "#b91c1c", border: "#fecaca" },
};

const selectStyle = {
  padding: "9px 12px",
  background: "#fff",
  border: `1.5px solid ${C.border}`,
  borderRadius: 12,
  fontSize: 12,
  color: C.textPrimary,
  outline: "none",
};

const actionStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 30,
  height: 30,
  background: "#fff",
  border: `1.5px solid ${C.border}`,
  borderRadius: 9,
  color: C.textPrimary,
  cursor: "pointer",
};

const buttonStyle = (primary) => ({
  display: "flex",
  alignItems: "center",
  gap: 8,
  padding: "9px 16px",
  background: primary ? C.orange : "#fff",
  color: primary ? "#fff" : C.textPrimary,
  border: primary ? "1.5px solid transparent" : `1.5px solid ${C.border}`,
  borderRadius: 12,
  fontSize: 10,
  fontWeight: 800,
  letterSpacing: "0.15em",
  textTransform: "uppercase",
  cursor: "pointer",
  boxShadow: primary ? "0 4px 12px rgba(249,115,22,0.25)" : "none",
  fontFamily: "system-ui, sans-serif",
});

const Users = () => {
  const dispatch = useDispatch();
  const { allUsers = [], loading, invites } = useSelector((state) => state.users);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [filters, setFilters] = useState({ course: "", className: "", status: "" });
  const [page, setPage] = useState(1);
  // { type: "create" | "edit" | "view" | "import", id }
  const [popup, setPopup] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    dispatch(getUsers());
    setTimeout(() => setMounted(true), 60);
  }, [dispatch]);

  const formatDate = (ts) => {
    if (!ts) return "—";
    return new Date(ts).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getInitials = (name) =>
    name ? name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) : "?";

  const q = useDebouncedValue(searchQuery).trim().toLowerCase();
  const filtered = allUsers.filter(
    (u) =>
      (!q || [u.name, u.email, u.libraryNo].some((v) => v?.toLowerCase().includes(q))) &&
      (!filters.course || u.course === filters.course) &&
      (!filters.className || u.className === filters.className) &&
      (!filters.status || (u.role === "user" && studentStatus(u).key === filters.status))
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const admins = allUsers.filter((u) => u.role === "admin").length;
  const members = allUsers.filter((u) => u.role !== "admin").length;
  const pending = allUsers.filter((u) => u.role === "user" && studentStatus(u).key === "pending").length;
  const toInvite = filtered.filter(needsInvite);
  const filtering = Boolean(q || filters.course || filters.className || filters.status);

  const setFilter = (name) => (e) => {
    setFilters((f) => ({ ...f, [name]: e.target.value }));
    setPage(1);
  };
  const search = (value) => {
    setSearchQuery(value);
    setPage(1);
  };
  const clearFilters = () => {
    search("");
    setFilters({ course: "", className: "", status: "" });
  };

  const withToast = async (action) => {
    try {
      const data = await action();
      toast.success(data.message);
      if (data.user) dispatch(userSaved(data.user));
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong");
      return false;
    }
  };

  const toggleActive = async (user) => {
    const active = user.isActive !== false;
    if (active && !window.confirm(`Deactivate ${user.name}? They will not be able to sign in.`)) return;
    setBusyId(user.id);
    await withToast(() => setStudentStatus(user.id, !active));
    setBusyId(null);
  };

  const resend = async (user) => {
    setBusyId(user.id);
    await withToast(() => resendInvite(user.id));
    setBusyId(null);
  };

  const inviteAll = async () => {
    const n = toInvite.length;
    if (!window.confirm(`Email a password setup link to ${n} student${n === 1 ? "" : "s"}?`)) return;
    setSending(true);
    if (await withToast(() => sendInvites(toInvite.map((u) => u.id)))) dispatch(getUsers());
    setSending(false);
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
          marginBottom: 24,
          opacity: mounted ? 1 : 0,
          transform: mounted ? "translateY(0)" : "translateY(-10px)",
          transition: "opacity 0.4s ease, transform 0.4s ease",
        }}
      >
        <p
          style={{
            fontSize: 9,
            fontWeight: 800,
            letterSpacing: "0.28em",
            textTransform: "uppercase",
            color: C.orange,
            margin: "0 0 6px",
          }}
        >
          Management
        </p>
        <h1
          style={{
            fontSize: 22,
            fontWeight: 900,
            color: C.textPrimary,
            fontFamily: "Georgia, serif",
            margin: 0,
            letterSpacing: "-0.02em",
          }}
        >
          User Base
        </h1>
        <p style={{ fontSize: 11, color: C.textMuted, margin: "5px 0 0" }}>
          Students and administrators. Only admins can create accounts.
        </p>
      </div>

      {/* ── Setup email notices ── */}
      {invites && (!invites.emailReady || invites.queued > 0) && (
        <p
          style={{
            fontSize: 12,
            color: "#9a3412",
            background: "#fff7ed",
            border: "1.5px solid #fed7aa",
            borderRadius: 12,
            padding: "10px 14px",
            margin: "0 0 16px",
          }}
        >
          {!invites.emailReady
            ? "Email is not set up on this server, so password setup links cannot be sent."
            : `${invites.queued} setup email${invites.queued === 1 ? "" : "s"} waiting to be sent. ${invites.sentToday} of ${invites.dailyLimit} sent in the last 24 hours.`}
        </p>
      )}

      {/* ── Stat chips row ── */}
      <div
        style={{
          display: "flex",
          gap: 10,
          marginBottom: 20,
          flexWrap: "wrap",
          opacity: mounted ? 1 : 0,
          transform: mounted ? "translateY(0)" : "translateY(10px)",
          transition: "opacity 0.4s ease 80ms, transform 0.4s ease 80ms",
        }}
      >
        {[
          { label: "Total Users", value: allUsers.length, color: C.textPrimary, bg: C.bgCard },
          { label: "Admins", value: admins, color: C.dark, bg: C.dark, light: true },
          { label: "Members", value: members, color: C.orange, bg: "#fff7ed", border: "rgba(249,115,22,0.2)" },
          { label: "Pending", value: pending, color: "#15803d", bg: "#f0fdf4", border: "#bbf7d0" },
        ].map(({ label, value, color, bg, light, border }) => (
          <div
            key={label}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "9px 16px",
              background: bg,
              border: `1.5px solid ${border || C.border}`,
              borderRadius: 12,
              boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
            }}
          >
            <span
              style={{
                fontSize: 16,
                fontWeight: 900,
                color: light ? "#fff" : color,
                fontFamily: "Georgia, serif",
                lineHeight: 1,
              }}
            >
              {value}
            </span>
            <span
              style={{
                fontSize: 9,
                fontWeight: 700,
                letterSpacing: "0.15em",
                textTransform: "uppercase",
                color: light ? "rgba(255,255,255,0.6)" : C.textMuted,
              }}
            >
              {label}
            </span>
          </div>
        ))}

        {/* Spacer + Search */}
        <div style={{ flex: 1, minWidth: 180, maxWidth: 300, marginLeft: "auto" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              padding: "9px 14px",
              background: searchFocused ? C.bgCard : C.bgDeep,
              border: `1.5px solid ${searchFocused ? C.orange : C.border}`,
              borderRadius: 12,
              boxShadow: searchFocused ? "0 0 0 3px rgba(249,115,22,0.1)" : "none",
              transition: "all 0.2s ease",
            }}
          >
            <Search size={13} color={searchFocused ? C.orange : C.textFaint} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => search(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              placeholder="Search name, email, lib no…"
              aria-label="Search users"
              style={{
                flex: 1,
                background: "transparent",
                border: "none",
                outline: "none",
                fontSize: 12,
                color: C.textPrimary,
                fontFamily: "system-ui, sans-serif",
              }}
            />
            {searchQuery && (
              <button
                onClick={() => search("")}
                aria-label="Clear search"
                style={{ background: "none", border: "none", cursor: "pointer", color: C.textFaint, display: "flex" }}
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

      </div>

      {/* ── Filters and actions ── */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 20 }}>
        <select aria-label="Filter by course" value={filters.course} onChange={setFilter("course")} style={selectStyle}>
          <option value="">All courses</option>
          {COURSES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Filter by class" value={filters.className} onChange={setFilter("className")} style={selectStyle}>
          <option value="">All classes</option>
          {CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Filter by status" value={filters.status} onChange={setFilter("status")} style={selectStyle}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="deactivated">Deactivated</option>
        </select>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginLeft: "auto" }}>
          {toInvite.length > 0 && invites?.emailReady && (
            <button type="button" onClick={inviteAll} disabled={sending} style={buttonStyle(false)}>
              <Send size={14} />
              Send invites ({toInvite.length})
            </button>
          )}
          <button type="button" onClick={() => setPopup({ type: "import" })} style={buttonStyle(false)}>
            <Upload size={14} />
            Import
          </button>
          <button type="button" onClick={() => setPopup({ type: "create" })} style={buttonStyle(true)}>
            <UserPlus size={14} />
            Add Student
          </button>
        </div>
      </div>

      {(popup?.type === "create" || popup?.type === "edit") && (
        <AddUserPopup studentId={popup.id} onClose={() => setPopup(null)} />
      )}
      {popup?.type === "view" && <ViewStudentPopup studentId={popup.id} onClose={() => setPopup(null)} />}
      {popup?.type === "import" && (
        <ImportStudentsPopup onClose={() => setPopup(null)} onImported={() => dispatch(getUsers())} />
      )}

      {/* ── Table card ── */}
      <div
        style={{
          background: C.bgCard,
          border: `1.5px solid ${C.border}`,
          borderRadius: 16,
          boxShadow: "0 2px 16px rgba(0,0,0,0.04)",
          overflow: "hidden",
          opacity: mounted ? 1 : 0,
          transform: mounted ? "translateY(0)" : "translateY(16px)",
          transition: "opacity 0.5s ease 160ms, transform 0.5s ease 160ms",
        }}
      >
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: C.bgDeep, borderBottom: `1.5px solid ${C.border}` }}>
                {COLUMNS.map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "12px 11px",
                      textAlign: "left",
                      fontSize: 8,
                      fontWeight: 800,
                      letterSpacing: "0.22em",
                      textTransform: "uppercase",
                      color: C.textFaint,
                      fontFamily: "system-ui, sans-serif",
                      whiteSpace: "nowrap",
                      background: C.bgDeep,
                    }}
                    className={h === "Actions" ? "col-actions" : undefined}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && allUsers.length === 0 ? (
                <tr>
                  <td colSpan={COLUMNS.length} style={{ padding: "60px 0", textAlign: "center" }}>
                    <div
                      style={{
                        width: 24,
                        height: 24,
                        border: `2px solid ${C.border}`,
                        borderTopColor: C.orange,
                        borderRadius: "50%",
                        animation: "spin 0.8s linear infinite",
                        margin: "0 auto",
                      }}
                    />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={COLUMNS.length} style={{ padding: "60px 0", textAlign: "center" }}>
                    <div
                      style={{
                        width: 48,
                        height: 48,
                        background: C.bgDeep,
                        border: `1.5px solid ${C.border}`,
                        borderRadius: 14,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        margin: "0 auto 12px",
                      }}
                    >
                      <UsersIcon size={20} color={C.textFaint} />
                    </div>
                    <p style={{ fontSize: 12, color: C.textMuted, margin: 0, fontWeight: 600 }}>
                      {filtering ? "No users match your search or filters" : "No users found"}
                    </p>
                  </td>
                </tr>
              ) : (
                shown.map((user, index) => (
                  <tr
                    key={user._id}
                    style={{
                      borderBottom: `1px solid ${C.border}`,
                      background: C.bgCard,
                      transition: "background 0.15s",
                      cursor: "default",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = C.bgDeep)}
                    onMouseLeave={(e) => (e.currentTarget.style.background = C.bgCard)}
                  >
                    {/* # */}
                    <td
                      style={{
                        padding: "14px 11px",
                        fontSize: 10,
                        color: C.textFaint,
                        fontFamily: "Georgia, serif",
                        fontWeight: 700,
                        width: 40,
                      }}
                    >
                      {(current - 1) * PAGE_SIZE + index + 1}
                    </td>

                    {/* User */}
                    <td style={{ padding: "14px 11px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            overflow: "hidden",
                            flexShrink: 0,
                            border: `2px solid rgba(249,115,22,0.15)`,
                            boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
                          }}
                        >
                          {user?.avatar?.url ? (
                            <img
                              src={user.avatar.url}
                              alt={user.name}
                              style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            />
                          ) : (
                            <div
                              style={{
                                width: "100%",
                                height: "100%",
                                background:
                                  user.role === "admin"
                                    ? C.dark
                                    : `linear-gradient(135deg, ${C.orange}, ${C.orangeDeep})`,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <span style={{ color: "#fff", fontSize: 10, fontWeight: 800 }}>
                                {getInitials(user.name)}
                              </span>
                            </div>
                          )}
                        </div>
                        <div>
                          <p
                            style={{
                              fontSize: 12,
                              fontWeight: 700,
                              color: C.textPrimary,
                              margin: 0,
                              fontFamily: "Georgia, serif",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {user.name}
                          </p>
                          <p style={{ fontSize: 11, color: C.textMuted, margin: "2px 0 0", whiteSpace: "nowrap" }}>
                            {user.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Library number */}
                    <td style={{ padding: "14px 11px", fontSize: 12, fontWeight: 700, color: C.textPrimary, fontFamily: "Georgia, serif", whiteSpace: "nowrap" }}>
                      {user.libraryNo || <span style={{ color: C.textFaint }}>—</span>}
                    </td>

                    {/* Status */}
                    <td style={{ padding: "14px 11px", whiteSpace: "nowrap" }}>
                      {(() => {
                        const status = user.role === "admin" ? { key: "active", label: "Active" } : studentStatus(user);
                        const colors = STATUS_COLORS[status.key];
                        return (
                          <>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "4px 10px",
                                background: colors.bg,
                                color: colors.color,
                                border: `1px solid ${colors.border}`,
                                borderRadius: 8,
                                fontSize: 9,
                                fontWeight: 800,
                                letterSpacing: "0.12em",
                                textTransform: "uppercase",
                              }}
                            >
                              {status.label}
                            </span>
                            {status.detail && (
                              <p title={user.inviteError || undefined} style={{ fontSize: 9, color: C.textMuted, margin: "4px 0 0" }}>
                                {status.detail}
                              </p>
                            )}
                          </>
                        );
                      })()}
                    </td>

                    {/* Course + class */}
                    <td style={{ padding: "14px 11px", fontSize: 11, color: C.textMuted, whiteSpace: "nowrap" }}>
                      {user.course ? (
                        <>
                          <span style={{ color: C.textPrimary, fontWeight: 700 }}>{user.course}</span>
                          {user.className && <span> · {user.className}</span>}
                        </>
                      ) : (
                        <span style={{ color: C.textFaint }}>—</span>
                      )}
                    </td>

                    {/* Gender */}
                    <td style={{ padding: "14px 11px", fontSize: 11, color: C.textMuted, whiteSpace: "nowrap" }}>
                      {user.gender || <span style={{ color: C.textFaint }}>—</span>}
                    </td>

                    {/* Role */}
                    <td style={{ padding: "14px 11px" }}>
                      {user.role === "admin" ? (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            padding: "4px 10px",
                            background: C.dark,
                            color: "#fff",
                            borderRadius: 8,
                            fontSize: 9,
                            fontWeight: 800,
                            letterSpacing: "0.12em",
                            textTransform: "uppercase",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <Shield size={9} color={C.orange} />
                          Admin
                        </span>
                      ) : (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            padding: "4px 10px",
                            background: "#fff7ed",
                            color: C.orange,
                            border: `1px solid rgba(249,115,22,0.2)`,
                            borderRadius: 8,
                            fontSize: 9,
                            fontWeight: 800,
                            letterSpacing: "0.12em",
                            textTransform: "uppercase",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <User size={9} color={C.orange} />
                          Member
                        </span>
                      )}
                    </td>

                    {/* Joined */}
                    <td
                      style={{
                        padding: "14px 11px",
                        fontSize: 11,
                        color: C.textMuted,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatDate(user.createdAt)}
                    </td>

                    {/* Books */}
                    <td style={{ padding: "14px 11px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: 800,
                            color: C.textPrimary,
                            fontFamily: "Georgia, serif",
                          }}
                        >
                          {user.activeBorrows ?? 0}
                        </span>
                        <span style={{ fontSize: 9, color: C.textFaint, fontWeight: 600 }}>
                          borrowed
                        </span>
                      </div>
                    </td>

                    {/* Actions (students only) */}
                    <td className="col-actions" style={{ padding: "14px 11px", whiteSpace: "nowrap", background: "inherit" }}>
                      {user.role === "user" && (
                        <div style={{ display: "flex", gap: 6 }}>
                          <button type="button" style={actionStyle} title="View" aria-label={`View ${user.name}`}
                            onClick={() => setPopup({ type: "view", id: user.id })}>
                            <Eye size={13} />
                          </button>
                          <button type="button" style={actionStyle} title="Edit" aria-label={`Edit ${user.name}`}
                            onClick={() => setPopup({ type: "edit", id: user.id })}>
                            <Pencil size={13} />
                          </button>
                          {!user.passwordSet && user.isActive !== false && (
                            <button type="button" style={actionStyle} disabled={busyId === user.id}
                              title="Send setup email" aria-label={`Send setup email to ${user.name}`}
                              onClick={() => resend(user)}>
                              <Send size={13} />
                            </button>
                          )}
                          <button type="button" disabled={busyId === user.id}
                            style={{ ...actionStyle, color: user.isActive === false ? "#15803d" : "#b91c1c" }}
                            title={user.isActive === false ? "Activate" : "Deactivate"}
                            aria-label={`${user.isActive === false ? "Activate" : "Deactivate"} ${user.name}`}
                            onClick={() => toggleActive(user)}>
                            {user.isActive === false ? <UserCheck size={13} /> : <UserX size={13} />}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        {filtered.length > 0 && (
          <div
            style={{
              padding: "10px 18px",
              borderTop: `1px solid ${C.border}`,
              background: C.bgDeep,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <p style={{ fontSize: 10, color: C.textMuted, margin: 0, fontWeight: 600 }}>
              Showing{" "}
              <span style={{ color: C.textPrimary, fontWeight: 800 }}>{shown.length}</span>{" "}
              of{" "}
              <span style={{ color: C.textPrimary, fontWeight: 800 }}>{filtered.length}</span>{" "}
              users
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {filtering && (
                <button
                  onClick={clearFilters}
                  style={{
                    fontSize: 10,
                    color: C.orange,
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    fontWeight: 700,
                    fontFamily: "system-ui",
                  }}
                >
                  Clear filters
                </button>
              )}
              {pages > 1 && (
                <>
                  <button type="button" style={buttonStyle(false)} disabled={current === 1} onClick={() => setPage(current - 1)}>
                    Previous
                  </button>
                  <span style={{ fontSize: 11, color: C.textMuted }}>Page {current} of {pages}</span>
                  <button type="button" style={buttonStyle(false)} disabled={current === pages} onClick={() => setPage(current + 1)}>
                    Next
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
        /* Actions stay in view when the table scrolls sideways */
        @media (min-width: 900px) {
          .col-actions { position: sticky; right: 0; box-shadow: -1px 0 0 ${C.border}; }
        }
      `}</style>
    </main>
  );
};

export default Users;