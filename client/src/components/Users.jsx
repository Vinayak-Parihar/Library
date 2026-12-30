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

import PageHeader from "./ui/PageHeader";

import { C } from "../constants/theme";
import SearchBox from "./ui/SearchBox";
import Button from "./ui/Button";
import StatChips from "./ui/StatChips";
import Spinner from "./ui/Spinner";
const PAGE_SIZE = 50;
const COLUMNS = ["#", "User", "Lib No", "Status", "Course", "Gender", "Role", "Joined", "Books", "Actions"];
const STATUS_COLORS = {
  active: { bg: C.successTint, color: C.success, border: C.successLine },
  pending: { bg: C.brandTint, color: C.orangeText, border: "#fed7aa" },
  deactivated: { bg: C.dangerTint, color: C.red, border: C.dangerLine },
};

const Users = () => {
  const dispatch = useDispatch();
  const { allUsers = [], loading, invites } = useSelector((state) => state.users);
  const [searchQuery, setSearchQuery] = useState("");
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
    <div className="page min-h-full bg-cream">
      {/* ── Page header ── */}
      <PageHeader title="User Base" subtitle="Students and administrators. Only admins can create accounts." />

      {/* ── Setup email notices ── */}
      {invites && (!invites.emailReady || invites.queued > 0) && (
        <p
          style={{
            fontSize: "var(--fs-small)",
            color: "#9a3412",
            background: C.brandTint,
            border: "1.5px solid #fed7aa",
            borderRadius: "var(--radius-md)",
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
        <StatChips items={[
          { label: "Total Users", value: allUsers.length, color: C.textPrimary, bg: C.bgCard },
          { label: "Admins", value: admins, color: C.dark, bg: C.dark, light: true },
          { label: "Members", value: members, color: C.orangeText, bg: C.brandTint, border: "rgba(249,115,22,0.2)" },
          { label: "Pending", value: pending, color: C.success, bg: C.successTint, border: C.successLine },
        ]} />

        {/* Search */}
        <SearchBox
          value={searchQuery}
          onChange={search}
          placeholder="Search name, email, lib no…"
          label="Search users"
          className="ml-auto w-full sm:w-72"
        />

      </div>

      {/* ── Filters and actions ── */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 20 }}>
        <select aria-label="Filter by course" value={filters.course} onChange={setFilter("course")} className="field-input !w-auto">
          <option value="">All courses</option>
          {COURSES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Filter by class" value={filters.className} onChange={setFilter("className")} className="field-input !w-auto">
          <option value="">All classes</option>
          {CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Filter by status" value={filters.status} onChange={setFilter("status")} className="field-input !w-auto">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="deactivated">Deactivated</option>
        </select>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginLeft: "auto" }}>
          {toInvite.length > 0 && invites?.emailReady && (
            <Button variant="outline" onClick={inviteAll} loading={sending} icon={Send}>
              Send invites ({toInvite.length})
            </Button>
          )}
          <Button variant="outline" onClick={() => setPopup({ type: "import" })} icon={Upload}>
            Import
          </Button>
          <Button onClick={() => setPopup({ type: "create" })} icon={UserPlus}>
            Add Student
          </Button>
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
          borderRadius: "var(--radius-lg)",
          boxShadow: "var(--shadow-soft)",
          overflow: "hidden",
          opacity: mounted ? 1 : 0,
          transform: mounted ? "translateY(0)" : "translateY(16px)",
          transition: "opacity 0.5s ease 160ms, transform 0.5s ease 160ms",
        }}
      >
        <div style={{ overflowX: "auto" }}>
          <table className="rtable-cards" style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: C.bgDeep, borderBottom: `1.5px solid ${C.border}` }}>
                {COLUMNS.map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "12px 11px",
                      textAlign: "left",
                      fontSize: "var(--fs-label)",
                      fontWeight: 600,
                      letterSpacing: "var(--tracking-eyebrow)",
                      textTransform: "uppercase",
                      color: C.textFaint,
                      fontFamily: "var(--font-sans)",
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
                    <Spinner className="py-0" />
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
                        borderRadius: "var(--radius-lg)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        margin: "0 auto 12px",
                      }}
                    >
                      <UsersIcon size={20} color={C.textFaint} />
                    </div>
                    <p style={{ fontSize: "var(--fs-small)", color: C.textMuted, margin: 0, fontWeight: 400 }}>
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
                    <td data-label="#" data-hide-sm
                      style={{
                        padding: "14px 11px",
                        fontSize: "var(--fs-caption)",
                        color: C.textFaint,
                        fontFamily: "var(--font-serif)",
                        fontWeight: 400,
                        width: 40,
                      }}
                    >
                      {(current - 1) * PAGE_SIZE + index + 1}
                    </td>

                    {/* User */}
                    <td data-label="User" data-primary style={{ padding: "14px 11px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: "var(--radius-sm)",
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
                              <span style={{ color: "#fff", fontSize: "var(--fs-caption)", fontWeight: 600 }}>
                                {getInitials(user.name)}
                              </span>
                            </div>
                          )}
                        </div>
                        <div style={{ minWidth: 150, maxWidth: 210, overflowWrap: "anywhere" }}>
                          <p
                            style={{
                              fontSize: "var(--fs-small)",
                              fontWeight: 600,
                              color: C.textPrimary,
                              margin: 0,
                              fontFamily: "var(--font-serif)",
                            }}
                          >
                            {user.name}
                          </p>
                          <p style={{ fontSize: "var(--fs-caption)", color: C.textMuted, margin: "2px 0 0" }}>
                            {user.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Library number */}
                    <td data-label="Lib no" style={{ padding: "14px 11px", fontSize: "var(--fs-small)", fontWeight: 500, color: C.textPrimary, fontFamily: "var(--font-serif)", whiteSpace: "nowrap" }}>
                      {user.libraryNo || <span style={{ color: C.textFaint }}>—</span>}
                    </td>

                    {/* Status */}
                    <td data-label="Status" style={{ padding: "14px 11px", whiteSpace: "nowrap" }}>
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
                                borderRadius: "var(--radius-sm)",
                                fontSize: "var(--fs-label)",
                                fontWeight: 600,
                                letterSpacing: "var(--tracking-label)",
                                textTransform: "uppercase",
                              }}
                            >
                              {status.label}
                            </span>
                            {status.detail && (
                              <p title={user.inviteError || undefined} style={{ fontSize: "var(--fs-caption)", color: C.textMuted, margin: "4px 0 0" }}>
                                {status.detail}
                              </p>
                            )}
                          </>
                        );
                      })()}
                    </td>

                    {/* Course + class */}
                    <td data-label="Course" style={{ padding: "14px 11px", fontSize: "var(--fs-caption)", color: C.textMuted, whiteSpace: "nowrap" }}>
                      {user.course ? (
                        <>
                          <span style={{ color: C.textPrimary, fontWeight: 500 }}>{user.course}</span>
                          {user.className && <span> · {user.className}</span>}
                        </>
                      ) : (
                        <span style={{ color: C.textFaint }}>—</span>
                      )}
                    </td>

                    {/* Gender */}
                    <td data-label="Gender" data-hide-sm style={{ padding: "14px 11px", fontSize: "var(--fs-caption)", color: C.textMuted, whiteSpace: "nowrap" }}>
                      {user.gender || <span style={{ color: C.textFaint }}>—</span>}
                    </td>

                    {/* Role */}
                    <td data-label="Role" style={{ padding: "14px 11px" }}>
                      {user.role === "admin" ? (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            padding: "4px 10px",
                            background: C.dark,
                            color: "#fff",
                            borderRadius: "var(--radius-sm)",
                            fontSize: "var(--fs-label)",
                            fontWeight: 600,
                            letterSpacing: "var(--tracking-label)",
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
                            background: C.brandTint,
                            color: C.orangeText,
                            border: `1px solid rgba(249,115,22,0.2)`,
                            borderRadius: "var(--radius-sm)",
                            fontSize: "var(--fs-label)",
                            fontWeight: 600,
                            letterSpacing: "var(--tracking-label)",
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
                    <td data-label="Joined" data-hide-sm
                      style={{
                        padding: "14px 11px",
                        fontSize: "var(--fs-caption)",
                        color: C.textMuted,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatDate(user.createdAt)}
                    </td>

                    {/* Books */}
                    <td data-label="Books" style={{ padding: "14px 11px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span
                          style={{
                            fontSize: "var(--fs-body)",
                            fontWeight: 500,
                            color: C.textPrimary,
                            fontFamily: "var(--font-serif)",
                          }}
                        >
                          {user.activeBorrows ?? 0}
                        </span>
                        <span style={{ fontSize: "var(--fs-caption)", color: C.textFaint, fontWeight: 400 }}>
                          borrowed
                        </span>
                      </div>
                    </td>

                    {/* Actions (students only) */}
                    <td data-label="Actions" data-actions className="col-actions" style={{ padding: "14px 11px", whiteSpace: "nowrap", background: "inherit" }}>
                      {user.role === "user" && (
                        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                          <button type="button" className="btn btn-outline btn-icon btn-sm" title="View" aria-label={`View ${user.name}`}
                            onClick={() => setPopup({ type: "view", id: user.id })}>
                            <Eye size={13} />
                          </button>
                          <button type="button" className="btn btn-outline btn-icon btn-sm" title="Edit" aria-label={`Edit ${user.name}`}
                            onClick={() => setPopup({ type: "edit", id: user.id })}>
                            <Pencil size={13} />
                          </button>
                          {!user.passwordSet && user.isActive !== false && (
                            <button type="button" className="btn btn-outline btn-icon btn-sm" disabled={busyId === user.id}
                              title="Send setup email" aria-label={`Send setup email to ${user.name}`}
                              onClick={() => resend(user)}>
                              <Send size={13} />
                            </button>
                          )}
                          <button type="button" disabled={busyId === user.id}
                            className="btn btn-outline btn-icon btn-sm" style={{ color: user.isActive === false ? C.success : C.red }}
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
            <p style={{ fontSize: "var(--fs-caption)", color: C.textMuted, margin: 0, fontWeight: 400 }}>
              Showing{" "}
              <span style={{ color: C.textPrimary, fontWeight: 600 }}>{shown.length}</span>{" "}
              of{" "}
              <span style={{ color: C.textPrimary, fontWeight: 600 }}>{filtered.length}</span>{" "}
              users
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {filtering && (
                <button
                  onClick={clearFilters}
                  style={{
                    fontSize: "var(--fs-caption)",
                    color: C.orangeText,
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    fontWeight: 600,
                    fontFamily: "var(--font-sans)",
                  }}
                >
                  Clear filters
                </button>
              )}
              {pages > 1 && (
                <>
                  <Button variant="outline" size="sm" disabled={current === 1} onClick={() => setPage(current - 1)}>
                    Previous
                  </Button>
                  <span style={{ fontSize: "var(--fs-caption)", color: C.textMuted }}>Page {current} of {pages}</span>
                  <Button variant="outline" size="sm" disabled={current === pages} onClick={() => setPage(current + 1)}>
                    Next
                  </Button>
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
    </div>
  );
};

export default Users;