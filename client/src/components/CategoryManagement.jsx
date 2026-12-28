import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import toast from "react-hot-toast";
import { Tags, Plus, Search, X, Pencil, Trash2, Check } from "lucide-react";
import {
  fetchCategories,
  addCategory,
  updateCategory,
  deleteCategory,
  resetCategorySlice,
} from "../store/slices/categorySlice";
import { fetchBooks } from "../store/slices/bookSlice";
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
  red: "#dc2626",
};

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

const iconButton = (color, disabled) => ({
  width: 30,
  height: 30,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: 9,
  border: `1.5px solid ${C.border}`,
  background: C.bgCard,
  color: disabled ? C.border : color,
  cursor: disabled ? "not-allowed" : "pointer",
  transition: "all 0.15s ease",
});

const CategoryManagement = () => {
  const dispatch = useDispatch();
  const { categories = [], loading, saving, error, message } = useSelector((state) => state.categories || {});

  const [newName, setNewName] = useState("");
  const [search, setSearch] = useState("");
  const [focused, setFocused] = useState(null); // "search" | "add" | null
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [mounted, setMounted] = useState(false);
  const editInputRef = useRef(null);

  useEffect(() => {
    dispatch(fetchCategories());
    const t = setTimeout(() => setMounted(true), 60);
    return () => clearTimeout(t);
  }, [dispatch]);

  useEffect(() => {
    if (message) {
      toast.success(message);
      dispatch(resetCategorySlice());
      dispatch(fetchBooks()); // book rows show the category name
    }
    if (error) {
      toast.error(error);
      dispatch(resetCategorySlice());
    }
  }, [dispatch, message, error]);

  useEffect(() => {
    if (editingId) editInputRef.current?.focus();
  }, [editingId]);

  const term = useDebouncedValue(search).trim().toLowerCase();
  const filtered = useMemo(
    () => categories.filter((c) => c.name.toLowerCase().includes(term)),
    [categories, term]
  );

  const totalBooks = categories.reduce((sum, c) => sum + (c.bookCount || 0), 0);
  const emptyCount = categories.filter((c) => !c.bookCount).length;

  const handleAdd = async (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const result = await dispatch(addCategory(name));
    if (addCategory.fulfilled.match(result)) setNewName("");
  };

  const startEdit = (category) => {
    setConfirmDeleteId(null);
    setEditingId(category._id);
    setEditName(category.name);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName("");
  };

  const saveEdit = async (category) => {
    const name = editName.trim();
    if (!name || name === category.name) return cancelEdit();
    const result = await dispatch(updateCategory({ id: category._id, name }));
    if (updateCategory.fulfilled.match(result)) cancelEdit();
  };

  const confirmDelete = async (category) => {
    await dispatch(deleteCategory(category._id));
    setConfirmDeleteId(null);
  };

  const fade = (delay, y) => ({
    opacity: mounted ? 1 : 0,
    transform: mounted ? "translateY(0)" : `translateY(${y}px)`,
    transition: `opacity 0.4s ease ${delay}ms, transform 0.4s ease ${delay}ms`,
  });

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
      <style>{`@keyframes ss-spin { to { transform: rotate(360deg); } }`}</style>

      {/* ── Page header ── */}
      <div style={{ marginBottom: 24, ...fade(0, -10) }}>
        <p style={{ fontSize: 9, fontWeight: 800, letterSpacing: "0.28em", textTransform: "uppercase", color: C.orange, margin: "0 0 6px" }}>
          Admin
        </p>
        <h1 style={{ fontSize: 22, fontWeight: 900, color: C.textPrimary, fontFamily: "Georgia, serif", margin: 0, letterSpacing: "-0.02em" }}>
          Categories
        </h1>
        <p style={{ fontSize: 11, color: C.textMuted, margin: "5px 0 0" }}>
          Add, rename and remove the categories used to organise books
        </p>
      </div>

      {/* ── Stat chips + controls ── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 20,
          ...fade(80, 10),
        }}
      >
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {[
            { label: "Categories", value: categories.length, bg: C.bgCard, border: C.border, color: C.textPrimary },
            { label: "Books Filed", value: totalBooks, bg: "#fff7ed", border: "rgba(249,115,22,0.25)", color: C.orangeDeep },
            ...(emptyCount > 0 ? [{ label: "Empty", value: emptyCount, bg: C.bgDeep, border: C.border, color: C.textMuted }] : []),
          ].map(({ label, value, bg, border, color }) => (
            <div
              key={label}
              style={{
                display: "flex", alignItems: "center", gap: 9,
                padding: "8px 14px",
                background: bg,
                border: `1.5px solid ${border}`,
                borderRadius: 12,
                boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
              }}
            >
              <span style={{ fontSize: 16, fontWeight: 900, color, fontFamily: "Georgia, serif", lineHeight: 1 }}>{value}</span>
              <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase", color: C.textMuted }}>{label}</span>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          {/* Search */}
          <div
            style={{
              display: "flex", alignItems: "center", gap: 9,
              padding: "9px 14px",
              background: focused === "search" ? C.bgCard : C.bgDeep,
              border: `1.5px solid ${focused === "search" ? C.orange : C.border}`,
              borderRadius: 12,
              boxShadow: focused === "search" ? "0 0 0 3px rgba(249,115,22,0.1)" : "none",
              transition: "all 0.2s ease",
              minWidth: 180,
            }}
          >
            <Search size={13} color={focused === "search" ? C.orange : C.textFaint} />
            <input
              type="text"
              placeholder="Search categories…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onFocus={() => setFocused("search")}
              onBlur={() => setFocused(null)}
              style={{ flex: 1, background: "transparent", border: "none", outline: "none", fontSize: 12, color: C.textPrimary }}
            />
            {search && (
              <button onClick={() => setSearch("")} style={{ background: "none", border: "none", cursor: "pointer", color: C.textFaint, display: "flex" }}>
                <X size={13} />
              </button>
            )}
          </div>

          {/* Add form */}
          <form onSubmit={handleAdd} style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input
              type="text"
              placeholder="New category name"
              value={newName}
              maxLength={50}
              onChange={(e) => setNewName(e.target.value)}
              onFocus={() => setFocused("add")}
              onBlur={() => setFocused(null)}
              style={{
                padding: "9px 14px",
                background: C.bgCard,
                border: `1.5px solid ${focused === "add" ? C.orange : C.border}`,
                borderRadius: 12,
                boxShadow: focused === "add" ? "0 0 0 3px rgba(249,115,22,0.1)" : "none",
                outline: "none",
                fontSize: 12,
                color: C.textPrimary,
                width: 190,
                transition: "all 0.2s ease",
              }}
            />
            <button
              type="submit"
              disabled={!newName.trim() || saving}
              style={{
                display: "inline-flex", alignItems: "center", gap: 7,
                padding: "9px 18px",
                background: !newName.trim() || saving ? C.textFaint : C.dark,
                color: "#fff",
                border: "none",
                borderRadius: 12,
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: "0.08em",
                cursor: !newName.trim() || saving ? "not-allowed" : "pointer",
                transition: "all 0.2s ease",
                boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
                whiteSpace: "nowrap",
              }}
              onMouseEnter={(e) => { if (newName.trim() && !saving) e.currentTarget.style.background = C.orange; }}
              onMouseLeave={(e) => { if (newName.trim() && !saving) e.currentTarget.style.background = C.dark; }}
            >
              <Plus size={13} />
              Add Category
            </button>
          </form>
        </div>
      </div>

      {/* ── Table ── */}
      <div
        style={{
          background: C.bgCard,
          border: `1.5px solid ${C.border}`,
          borderRadius: 16,
          boxShadow: "0 2px 16px rgba(0,0,0,0.04)",
          overflow: "hidden",
          ...fade(160, 16),
        }}
      >
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", minWidth: 620 }}>
            {/* Fixed widths so columns do not shift while a row is being renamed */}
            <colgroup>
              <col style={{ width: 56 }} />
              <col />
              <col style={{ width: 110 }} />
              <col style={{ width: 150 }} />
              <col style={{ width: 190 }} />
            </colgroup>
            <thead>
              <tr style={{ background: C.bgDeep, borderBottom: `1.5px solid ${C.border}` }}>
                {["#", "Category", "Books", "Created", "Actions"].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "12px 18px",
                      textAlign: h === "Actions" ? "right" : "left",
                      fontSize: 8, fontWeight: 800, letterSpacing: "0.22em",
                      textTransform: "uppercase", color: C.textFaint, whiteSpace: "nowrap",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && categories.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: "60px 0", textAlign: "center" }}>
                    <div style={{ width: 24, height: 24, border: `2px solid ${C.border}`, borderTopColor: C.orange, borderRadius: "50%", animation: "ss-spin 0.8s linear infinite", margin: "0 auto" }} />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: "60px 0", textAlign: "center" }}>
                    <div style={{ width: 52, height: 52, background: C.bgDeep, border: `1.5px solid ${C.border}`, borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
                      <Tags size={22} color={C.textFaint} />
                    </div>
                    <p style={{ fontSize: 12, color: C.textMuted, margin: 0, fontWeight: 700, fontFamily: "Georgia, serif" }}>
                      {term ? "No categories match your search" : "No categories yet"}
                    </p>
                    <p style={{ fontSize: 10, color: C.textFaint, margin: "5px 0 0" }}>
                      {term ? "Try a different keyword" : "Add your first category above"}
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((category, index) => {
                  const isEditing = editingId === category._id;
                  const isConfirming = confirmDeleteId === category._id;
                  const hasBooks = category.bookCount > 0;

                  return (
                    <tr
                      key={category._id}
                      style={{ borderBottom: `1px solid ${C.border}`, transition: "background 0.15s" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = C.bgDeep)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                    >
                      <td style={{ padding: "12px 18px", fontSize: 11, color: C.textFaint, fontWeight: 700 }}>
                        {index + 1}
                      </td>

                      <td style={{ padding: "12px 18px" }}>
                        {isEditing ? (
                          <input
                            ref={editInputRef}
                            value={editName}
                            maxLength={50}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") saveEdit(category);
                              if (e.key === "Escape") cancelEdit();
                            }}
                            style={{
                              padding: "7px 12px",
                              border: `1.5px solid ${C.orange}`,
                              borderRadius: 10,
                              boxShadow: "0 0 0 3px rgba(249,115,22,0.1)",
                              outline: "none",
                              fontSize: 12,
                              color: C.textPrimary,
                              width: "100%",
                              maxWidth: 260,
                            }}
                          />
                        ) : (
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{
                              width: 28, height: 28, borderRadius: 8,
                              background: hasBooks ? "#fff7ed" : C.bgDeep,
                              border: `1px solid ${hasBooks ? "rgba(249,115,22,0.2)" : C.border}`,
                              display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                            }}>
                              <Tags size={13} color={hasBooks ? C.orange : C.textFaint} />
                            </span>
                            <span style={{ fontSize: 13, fontWeight: 700, color: C.textPrimary, fontFamily: "Georgia, serif" }}>
                              {category.name}
                            </span>
                          </div>
                        )}
                      </td>

                      <td style={{ padding: "12px 18px" }}>
                        <span style={{
                          display: "inline-block",
                          minWidth: 28,
                          padding: "3px 10px",
                          borderRadius: 99,
                          textAlign: "center",
                          fontSize: 11,
                          fontWeight: 800,
                          background: hasBooks ? "#fff7ed" : C.bgDeep,
                          color: hasBooks ? C.orangeDeep : C.textFaint,
                          border: `1px solid ${hasBooks ? "rgba(249,115,22,0.2)" : C.border}`,
                        }}>
                          {category.bookCount ?? 0}
                        </span>
                      </td>

                      <td style={{ padding: "12px 18px", fontSize: 11, color: C.textMuted, whiteSpace: "nowrap" }}>
                        {formatDate(category.createdAt)}
                      </td>

                      <td style={{ padding: "12px 18px", textAlign: "right", whiteSpace: "nowrap" }}>
                        {isEditing ? (
                          <div style={{ display: "inline-flex", gap: 6 }}>
                            <button title="Save (Enter)" disabled={saving} onClick={() => saveEdit(category)} style={iconButton("#15803d", saving)}>
                              <Check size={14} />
                            </button>
                            <button title="Cancel (Esc)" onClick={cancelEdit} style={iconButton(C.textMuted)}>
                              <X size={14} />
                            </button>
                          </div>
                        ) : isConfirming ? (
                          <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: C.red, marginRight: 4 }}>Delete?</span>
                            <button
                              disabled={saving}
                              onClick={() => confirmDelete(category)}
                              style={{ padding: "6px 12px", borderRadius: 9, border: "none", background: C.red, color: "#fff", fontSize: 11, fontWeight: 800, cursor: saving ? "not-allowed" : "pointer" }}
                            >
                              Yes
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              style={{ padding: "6px 12px", borderRadius: 9, border: `1.5px solid ${C.border}`, background: C.bgCard, color: C.textMuted, fontSize: 11, fontWeight: 800, cursor: "pointer" }}
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: "inline-flex", gap: 6 }}>
                            <button title="Rename" onClick={() => startEdit(category)} style={iconButton(C.orange)}>
                              <Pencil size={13} />
                            </button>
                            <button
                              title={hasBooks ? `Has ${category.bookCount} book${category.bookCount === 1 ? "" : "s"}: move or delete them first` : "Delete"}
                              disabled={hasBooks}
                              onClick={() => { setEditingId(null); setConfirmDeleteId(category._id); }}
                              style={iconButton(C.red, hasBooks)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
};

export default CategoryManagement;
