import React, { useEffect, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { BookA, BookOpen, Clock, AlertCircle, RotateCcw } from "lucide-react";
import toast from "react-hot-toast";
import { fetchAllBorrows, resetBorrowSlice } from "../store/slices/borrowSlice";
import { toggleReturnBookPopup } from "../store/slices/popUpSlice";
import ReturnBookPopup from "../popups/ReturnBookPopup";

import PageHeader from "./ui/PageHeader";

import { C } from "../constants/theme";
import StatChips from "./ui/StatChips";
import Tabs from "./ui/Tabs";
import Button from "./ui/Button";
import EmptyState from "./ui/EmptyState";
import Spinner from "./ui/Spinner";
const Catalog = () => {
  const dispatch = useDispatch();
  const { returnBookPopup } = useSelector((state) => state.popup);
  const { loading, error, message, allBorrows = [] } = useSelector((state) => state.borrow);

  const [filter, setFilter] = useState("borrowed");
  const [borrowedBookId, setBorrowedBookId] = useState("");
  const [email, setEmail] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    dispatch(fetchAllBorrows());
    setTimeout(() => setMounted(true), 60);
  }, [dispatch]);

  useEffect(() => {
    if (message) {
      toast.success(message);
      dispatch(fetchAllBorrows());
      dispatch(resetBorrowSlice());
    }
    if (error) {
      toast.error(error);
      dispatch(resetBorrowSlice());
    }
  }, [message, error, dispatch]);

  const formatDate = (ts) => {
    if (!ts) return "—";
    return new Date(ts).toLocaleDateString("en-US", {
      month: "short", day: "numeric", year: "numeric",
    });
  };

  const currentDate = new Date();
  const borrowedBooks = allBorrows.filter((b) => new Date(b.dueDate) >= currentDate && !b.returned);
  const overdueBooks = allBorrows.filter((b) => new Date(b.dueDate) < currentDate && !b.returned);
  const booksToDisplay = filter === "borrowed" ? borrowedBooks : overdueBooks;

  const openReturnBookPopup = (borrowId, userEmail) => {
    setBorrowedBookId(borrowId);
    setEmail(userEmail);
    dispatch(toggleReturnBookPopup());
  };

  const tabs = [
    { key: "borrowed", label: "Active", count: borrowedBooks.length },
    { key: "overdue", label: "Overdue", count: overdueBooks.length },
  ];

  const getInitials = (name) =>
    name ? name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) : "?";

  return (
    <>
      <div className="page min-h-full bg-cream">
        {/* ── Page header ── */}
        <PageHeader title="Borrow Inventory" subtitle="Track all active and overdue borrowings across the library" />

        {/* ── Stat chips + tabs ── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 20,
            opacity: mounted ? 1 : 0,
            transform: mounted ? "translateY(0)" : "translateY(10px)",
            transition: "opacity 0.4s ease 80ms, transform 0.4s ease 80ms",
          }}
        >
          {/* Stat chips */}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <StatChips items={[
              { label: "Total", value: allBorrows.filter(b => !b.returned).length, bg: C.bgCard, border: C.border, color: C.textPrimary },
              { label: "Active", value: borrowedBooks.length, bg: C.brandTint, border: "rgba(249,115,22,0.2)", color: C.orangeText },
              { label: "Overdue", value: overdueBooks.length, bg: C.dangerTint, border: C.dangerLine, color: C.red },
            ]} />
          </div>

          {/* Toggle tabs */}
          <Tabs variant="segmented" label="Borrow status" value={filter} onChange={setFilter} items={tabs.map((t) => ({ ...t, tone: t.key === "overdue" ? "danger" : undefined }))} />
        </div>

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
                  {["#", "Book", "Borrower", "Borrowed On", "Due Date", "Status", "Action"].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "12px 18px", textAlign: "left",
                        fontSize: "var(--fs-label)", fontWeight: 600, letterSpacing: "var(--tracking-eyebrow)",
                        textTransform: "uppercase", color: C.textFaint,
                        fontFamily: "var(--font-sans)", whiteSpace: "nowrap",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} style={{ padding: "60px 0", textAlign: "center" }}>
                      <Spinner className="py-0" />
                    </td>
                  </tr>
                ) : booksToDisplay.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState
                        icon={BookA}
                        title={`No ${filter === "borrowed" ? "active" : "overdue"} books found`}
                        description={filter === "borrowed" ? "No books are currently borrowed." : "All borrowings are within their due date."}
                      />
                    </td>
                  </tr>
                ) : (
                  booksToDisplay.map((record, index) => {
                    const overdue = new Date(record.dueDate) < currentDate;
                    return (
                      <tr
                        key={record._id}
                        style={{ borderBottom: `1px solid ${C.border}`, transition: "background 0.15s" }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = C.bgDeep)}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                      >
                        {/* # */}
                        <td data-label="#" data-hide-sm style={{ padding: "14px 18px", fontSize: "var(--fs-caption)", color: C.textFaint, fontFamily: "var(--font-serif)", fontWeight: 400, width: 40 }}>
                          {index + 1}
                        </td>

                        {/* Book */}
                        <td data-label="Book" data-primary style={{ padding: "14px 18px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            <div style={{ width: 36, height: 50, borderRadius: 6, overflow: "hidden", flexShrink: 0, border: `1px solid ${C.border}`, boxShadow: "2px 2px 8px rgba(0,0,0,0.1)" }}>
                              {record.book?.coverImage?.url ? (
                                <img
                                  src={record.book.coverImage.url}
                                  alt="cover"
                                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                  onError={(e) => { e.target.style.display = "none"; e.target.parentNode.style.background = C.dark; }}
                                />
                              ) : (
                                <div style={{ width: "100%", height: "100%", background: C.dark, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                  <BookOpen size={12} color="#fff" />
                                </div>
                              )}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <p style={{ fontSize: "var(--fs-small)", fontWeight: 600, color: C.textPrimary, margin: 0, fontFamily: "var(--font-serif)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 180 }}>
                                {record.book?.title || "Unknown Title"}
                              </p>
                              <p style={{ fontSize: "var(--fs-caption)", color: C.textMuted, margin: "3px 0 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 180 }}>
                                {record.book?.author || "Unknown Author"}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Borrower */}
                        <td data-label="Borrower" style={{ padding: "14px 18px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                            <div style={{ width: 28, height: 28, borderRadius: "var(--radius-sm)", overflow: "hidden", flexShrink: 0, border: `1.5px solid rgba(249,115,22,0.15)` }}>
                              {record.user?.avatar?.url ? (
                                <img src={record.user.avatar.url} alt={record.user.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                              ) : (
                                <div style={{ width: "100%", height: "100%", background: `linear-gradient(135deg, ${C.orange}, ${C.orangeDeep})`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                  <span style={{ color: "#fff", fontSize: "var(--fs-caption)", fontWeight: 600 }}>{getInitials(record.user?.name)}</span>
                                </div>
                              )}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <p style={{ fontSize: "var(--fs-caption)", fontWeight: 600, color: C.textPrimary, margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 130 }}>
                                {record.user?.name || "N/A"}
                              </p>
                              <p style={{ fontSize: "var(--fs-caption)", color: C.textMuted, margin: "2px 0 0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 130 }}>
                                {record.user?.email || "N/A"}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Borrowed On */}
                        <td data-label="Borrowed on" style={{ padding: "14px 18px", fontSize: "var(--fs-caption)", color: C.textMuted, whiteSpace: "nowrap" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                            <Clock size={10} color={C.textFaint} />
                            {formatDate(record.borrowDate || record.createdAt)}
                          </div>
                        </td>

                        {/* Due Date */}
                        <td data-label="Due date" style={{ padding: "14px 18px", whiteSpace: "nowrap" }}>
                          <span style={{ fontSize: "var(--fs-caption)", fontWeight: 500, color: overdue ? C.dangerBright : C.textMuted }}>
                            {overdue && <AlertCircle size={10} color={C.dangerBright} style={{ display: "inline", marginRight: 4, verticalAlign: "middle" }} />}
                            {formatDate(record.dueDate)}
                          </span>
                        </td>

                        {/* Status */}
                        <td data-label="Status" style={{ padding: "14px 18px" }}>
                          {overdue ? (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", background: C.dangerTint, color: C.red, border: `1px solid ${C.dangerLine}`, borderRadius: "var(--radius-sm)", fontSize: "var(--fs-label)", fontWeight: 600, letterSpacing: "var(--tracking-label)", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                              <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.dangerBright, display: "inline-block", animation: "pulse 1.5s infinite" }} />
                              Overdue
                            </span>
                          ) : (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", background: C.brandTint, color: C.orangeText, border: `1px solid rgba(249,115,22,0.2)`, borderRadius: "var(--radius-sm)", fontSize: "var(--fs-label)", fontWeight: 600, letterSpacing: "var(--tracking-label)", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                              <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.orange, display: "inline-block", animation: "pulse 2s infinite" }} />
                              In Use
                            </span>
                          )}
                        </td>

                        {/* Action */}
                        <td data-label="Action" data-actions style={{ padding: "14px 18px" }}>
                          <Button
                            size="sm"
                            variant="outline"
                            icon={RotateCcw}
                            onClick={() => openReturnBookPopup(record._id, record.user?.email)}
                            aria-label={`Return ${record.book?.title || "this book"}`}
                          >
                            Return
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          {booksToDisplay.length > 0 && (
            <div style={{ padding: "10px 18px", borderTop: `1px solid ${C.border}`, background: C.bgDeep }}>
              <p style={{ fontSize: "var(--fs-caption)", color: C.textMuted, margin: 0, fontWeight: 400 }}>
                Showing <span style={{ color: C.textPrimary, fontWeight: 600 }}>{booksToDisplay.length}</span>{" "}
                {filter === "borrowed" ? "active" : "overdue"}{" "}
                {booksToDisplay.length === 1 ? "record" : "records"}
              </p>
            </div>
          )}
        </div>
      </div>

      {returnBookPopup && <ReturnBookPopup borrowId={borrowedBookId} email={email} />}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
      `}</style>
    </>
  );
};

export default Catalog;