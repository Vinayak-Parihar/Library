import React, { useEffect, useState } from "react";
import { BookA, Eye, BookOpen, Plus, RefreshCw } from "lucide-react";
import { useSelector, useDispatch } from "react-redux";
import { toggleReadBookPopup, toggleRecordBookPopup, toggleAddBookPopup } from "../store/slices/popUpSlice";
import toast from "react-hot-toast";
import { fetchAllBorrows, resetBorrowSlice } from "../store/slices/borrowSlice";
import { fetchBooks, resetBookSlice } from "../store/slices/bookSlice";

import AddBookPopup from "../popups/AddBookPopup";
import IssueBookPopup from "../popups/IssueBookPopup";
import ReadBookPopup from "../popups/ReadBookPopup";
import useDebouncedValue from "../hooks/useDebouncedValue";

import PageHeader from "./ui/PageHeader";

import { C } from "../constants/theme";
import SearchBox from "./ui/SearchBox";
import Button from "./ui/Button";
import EmptyState from "./ui/EmptyState";
import StatChips from "./ui/StatChips";
import Spinner from "./ui/Spinner";
// Columns left out beside the side menu on tablets and small laptops, so Status and the buttons
// stay on screen. The author moves under the title; "View details" shows the rest.
const HIDDEN_WHEN_NARROW = {
  "#": "md:max-xl:hidden",
  Author: "md:max-xl:hidden",
  Price: "md:max-xl:hidden",
  Qty: "md:max-xl:hidden",
  Category: "md:max-lg:hidden",
};
const TIGHT = "md:max-lg:px-2.5!"; // less padding on tablets

const BookManagement = () => {
  const dispatch = useDispatch();

  const { loading, error, fetchError, message, books = [] } = useSelector((state) => state.books || {});
  const { isAuthenticated, user } = useSelector((state) => state.auth || {});
  const { recordBookPopup, readBookPopup, addBookPopup } = useSelector((state) => state.popup || {});
  const { error: borrowError, message: borrowMessage } = useSelector((state) => state.borrow || {});

  const [readBook, setReadBook] = useState({});
  const [issuingBook, setIssuingBook] = useState(null);
  const [searchedKeyword, setSearchedKeyword] = useState("");
  const [mounted, setMounted] = useState(false);

  const isAdmin = user?.role === "admin";

  const openReadBookPopup = (id) => {
    const book = books.find((b) => b._id === id);
    setReadBook(book || {});
    dispatch(toggleReadBookPopup());
  };

  const openIssueBookPopup = (book) => {
    setIssuingBook(book);
    dispatch(toggleRecordBookPopup());
  };

  useEffect(() => {
    dispatch(fetchBooks());
    setTimeout(() => setMounted(true), 60);
  }, [dispatch]);

  useEffect(() => {
    if (message || borrowMessage) {
      toast.success(message || borrowMessage);
      dispatch(fetchBooks());
      if (isAdmin) dispatch(fetchAllBorrows());
      dispatch(resetBookSlice());
      dispatch(resetBorrowSlice());
    }
    if (error || borrowError) {
      toast.error(error || borrowError);
      dispatch(resetBookSlice());
      dispatch(resetBorrowSlice());
    }
  }, [dispatch, message, error, borrowMessage, borrowError, isAdmin]);

  const keyword = useDebouncedValue(searchedKeyword);
  const searchedBooks = books.filter((book) =>
    [book.title, book.author].some((value) => value?.toLowerCase().includes(keyword.trim().toLowerCase()))
  );
  const loadFailed = fetchError && books.length === 0;

  const available = books.filter((b) => b.quantity > 0).length;
  const outOfStock = books.filter((b) => b.quantity === 0).length;

  return (
    <>
      <div className="page min-h-full bg-cream">
        {/* ── Page header ── */}
        <PageHeader
          eyebrow={isAdmin ? "Admin" : "Student"}
          title={isAdmin ? "Book Management" : "Library Catalog"}
          subtitle={isAdmin ? "Manage books and issue them to students" : "See what the library has. To borrow a book, ask at the library counter."}
        />

        {/* ── Stat chips + controls row ── */}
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
              { label: "Total Books", value: books.length, bg: C.bgCard, border: C.border, color: C.textPrimary },
              { label: "Available", value: available, bg: C.successTint, border: C.successLine, color: C.success },
              ...(outOfStock > 0
                ? [{ label: "Out of Stock", value: outOfStock, bg: C.dangerTint, border: C.dangerLine, color: C.red }]
                : []),
            ]} />
          </div>

          {/* Right controls */}
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <SearchBox
              value={searchedKeyword}
              onChange={setSearchedKeyword}
              placeholder="Title or author…"
              label="Search books by title or author"
              className="w-full sm:w-64"
            />

            {/* Add Book button (admin only) */}
            {isAuthenticated && isAdmin && (
              <Button onClick={() => dispatch(toggleAddBookPopup())} icon={Plus}>
                Add New Book
              </Button>
            )}
          </div>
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
                  {["#", "Book", "Author", "Category", "Price", "Qty", "Status", "Actions"].map((h) => (
                    <th
                      key={h}
                      className={`${HIDDEN_WHEN_NARROW[h] || ""} ${TIGHT}`}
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
                {loading && books.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: "60px 0", textAlign: "center" }}>
                      <Spinner className="py-0" />
                    </td>
                  </tr>
                ) : loadFailed ? (
                  <tr>
                    <td colSpan={8}>
                      <div role="alert">
                        <EmptyState
                          icon={RefreshCw}
                          title="The books could not be loaded"
                          description={fetchError}
                          action={<Button onClick={() => dispatch(fetchBooks())}>Try again</Button>}
                        />
                      </div>
                    </td>
                  </tr>
                ) : searchedBooks.length === 0 ? (
                  <tr>
                    <td colSpan={8}>
                      <EmptyState
                        icon={BookA}
                        title={keyword ? "No books match your search" : "No books in the catalog"}
                        description={keyword ? "Try a different keyword." : isAdmin ? "Add your first book to get started." : "Check back later."}
                        action={isAdmin && !keyword ? <Button icon={Plus} onClick={() => dispatch(toggleAddBookPopup())}>Add New Book</Button> : undefined}
                      />
                    </td>
                  </tr>
                ) : (
                  searchedBooks.map((book, index) => (
                    <tr
                      key={book._id}
                      style={{ borderBottom: `1px solid ${C.border}`, transition: "background 0.15s" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = C.bgDeep)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                    >
                      {/* # */}
                      <td data-label="#" data-hide-sm className={HIDDEN_WHEN_NARROW["#"]} style={{ padding: "14px 18px", fontSize: "var(--fs-caption)", color: C.textFaint, fontFamily: "var(--font-serif)", fontWeight: 400, width: 40 }}>
                        {index + 1}
                      </td>

                      {/* Book */}
                      <td data-label="Book" data-primary className={TIGHT} style={{ padding: "14px 18px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <div style={{ width: 36, height: 50, borderRadius: 6, overflow: "hidden", flexShrink: 0, border: `1px solid ${C.border}`, boxShadow: "2px 2px 8px rgba(0,0,0,0.1)" }}>
                            {book.coverImage?.url ? (
                              <img
                                src={book.coverImage.url}
                                alt={book.title}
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
                            <p style={{ fontSize: "var(--fs-small)", fontWeight: 600, color: C.textPrimary, margin: 0, fontFamily: "var(--font-serif)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 160 }}>
                              {book.title}
                            </p>
                            <p className="m-0 mt-0.5 hidden max-w-40 truncate text-xs text-ink-soft md:max-xl:block">{book.author}</p>
                          </div>
                        </div>
                      </td>

                      {/* Author */}
                      <td data-label="Author" className={HIDDEN_WHEN_NARROW.Author} style={{ padding: "14px 18px", fontSize: "var(--fs-caption)", color: C.textMuted, minWidth: 150 }}>
                        {book.author}
                      </td>

                      {/* Category */}
                      <td data-label="Category" className={HIDDEN_WHEN_NARROW.Category} style={{ padding: "14px 18px" }}>
                        <span style={{
                          display: "inline-block",
                          padding: "4px 10px",
                          background: C.bgDeep,
                          border: `1px solid ${C.border}`,
                          borderRadius: "var(--radius-sm)",
                          fontSize: "var(--fs-label)",
                          fontWeight: 600,
                          letterSpacing: "var(--tracking-label)",
                          textTransform: "uppercase",
                          color: C.textMuted,
                          whiteSpace: "nowrap",
                        }}>
                          {book.category}
                        </span>
                      </td>

                      {/* Price */}
                      <td data-label="Price" className={HIDDEN_WHEN_NARROW.Price} style={{ padding: "14px 18px" }}>
                        <span style={{ fontSize: "var(--fs-small)", fontWeight: 600, color: C.textPrimary, fontFamily: "var(--font-serif)" }}>
                          ₹{book.price}
                        </span>
                      </td>

                      {/* Qty */}
                      <td data-label="Qty" className={HIDDEN_WHEN_NARROW.Qty} style={{ padding: "14px 18px" }}>
                        <span style={{
                          fontSize: "var(--fs-body)",
                          fontWeight: 500,
                          color: book.quantity === 0 ? C.dangerBright : book.quantity <= 3 ? C.orange : C.textPrimary,
                          fontFamily: "var(--font-serif)",
                        }}>
                          {book.quantity}
                        </span>
                      </td>

                      {/* Status */}
                      <td data-label="Status" className={TIGHT} style={{ padding: "14px 18px" }}>
                        {book.quantity > 0 ? (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", background: C.successTint, color: C.success, border: `1px solid ${C.successLine}`, borderRadius: "var(--radius-sm)", fontSize: "var(--fs-label)", fontWeight: 600, letterSpacing: "var(--tracking-label)", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                            <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.green, display: "inline-block", animation: "pulse 2s infinite" }} />
                            Available
                          </span>
                        ) : (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", background: C.dangerTint, color: C.red, border: `1px solid ${C.dangerLine}`, borderRadius: "var(--radius-sm)", fontSize: "var(--fs-label)", fontWeight: 600, letterSpacing: "var(--tracking-label)", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                            <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.dangerBright, display: "inline-block" }} />
                            Out of Stock
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td data-label="Actions" data-actions className={TIGHT} style={{ padding: "14px 18px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "flex-end" }}>
                          {/* View */}
                          <button
                            type="button"
                            onClick={() => openReadBookPopup(book._id)}
                            title="View details"
                            aria-label={`View details of ${book.title}`}
                            className="btn btn-outline btn-icon btn-sm"
                          >
                            <Eye size={14} aria-hidden="true" />
                          </button>

                          {/* Issue to a student (books are handed out at the counter) */}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => openIssueBookPopup(book)}
                              disabled={book.quantity === 0}
                              title={book.quantity === 0 ? "Out of stock" : "Issue to a student"}
                              aria-label={book.quantity === 0 ? `${book.title} is out of stock` : `Issue ${book.title} to a student`}
                              className="btn btn-primary btn-icon btn-sm"
                            >
                              <BookOpen size={14} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          {searchedBooks.length > 0 && (
            <div style={{ padding: "10px 18px", borderTop: `1px solid ${C.border}`, background: C.bgDeep, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <p style={{ fontSize: "var(--fs-caption)", color: C.textMuted, margin: 0, fontWeight: 400 }}>
                Showing <span style={{ color: C.textPrimary, fontWeight: 600 }}>{searchedBooks.length}</span> of{" "}
                <span style={{ color: C.textPrimary, fontWeight: 600 }}>{books.length}</span> books
              </p>
              {searchedKeyword && (
                <Button variant="ghost" size="sm" onClick={() => setSearchedKeyword("")}>
                  Clear search
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {addBookPopup && <AddBookPopup />}
      {recordBookPopup && issuingBook && <IssueBookPopup book={issuingBook} />}
      {readBookPopup && <ReadBookPopup book={readBook} />}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
      `}</style>
    </>
  );
};

export default BookManagement;