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

import PageHeader from "./ui/PageHeader";

import { C } from "../constants/theme";
import SearchBox from "./ui/SearchBox";
import StatChips from "./ui/StatChips";
import Button from "./ui/Button";
import EmptyState from "./ui/EmptyState";
const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

const CategoryManagement = () => {
  const dispatch = useDispatch();
  const { categories = [], loading, saving, error, message } = useSelector((state) => state.categories || {});

  const [newName, setNewName] = useState("");
  const [search, setSearch] = useState("");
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
    <div className="page min-h-full bg-cream">
      <style>{`@keyframes ss-spin { to { transform: rotate(360deg); } }`}</style>

      {/* ── Page header ── */}
      <PageHeader title="Categories" subtitle="Add, rename and remove the categories used to organise books" />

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
          <StatChips items={[
            { label: "Categories", value: categories.length, bg: C.bgCard, border: C.border, color: C.textPrimary },
            { label: "Books Filed", value: totalBooks, bg: C.brandTint, border: "rgba(249,115,22,0.25)", color: C.orangeText },
            ...(emptyCount > 0 ? [{ label: "Empty", value: emptyCount, bg: C.bgDeep, border: C.border, color: C.textMuted }] : []),
          ]} />
        </div>

        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search categories…"
            label="Search categories"
            className="w-full sm:w-60"
          />
          <form onSubmit={handleAdd} className="flex w-full gap-2 sm:w-auto">
            <input
              type="text"
              aria-label="New category name"
              placeholder="New category name"
              value={newName}
              maxLength={50}
              onChange={(e) => setNewName(e.target.value)}
              className="field-input min-w-0 flex-1 sm:w-52 sm:flex-none"
            />
            <Button type="submit" icon={Plus} disabled={!newName.trim() || saving} loading={saving}>
              Add Category
            </Button>
          </form>
        </div>
      </div>

      {/* ── Table ── */}
      <div
        style={{
          background: C.bgCard,
          border: `1.5px solid ${C.border}`,
          borderRadius: "var(--radius-lg)",
          boxShadow: "var(--shadow-soft)",
          overflow: "hidden",
          ...fade(160, 16),
        }}
      >
        <div style={{ overflowX: "auto" }}>
          <table className="rtable-lean" style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", minWidth: 620 }}>
            {/* Fixed widths so columns do not shift while a row is being renamed */}
            <colgroup>
              <col data-hide-sm style={{ width: 56 }} />
              <col />
              <col style={{ width: 110 }} />
              <col data-hide-sm style={{ width: 150 }} />
              <col style={{ width: 190 }} />
            </colgroup>
            <thead>
              <tr style={{ background: C.bgDeep, borderBottom: `1.5px solid ${C.border}` }}>
                {["#", "Category", "Books", "Created", "Actions"].map((h) => (
                  <th
                    data-hide-sm={h === "#" || h === "Created" ? true : undefined}
                    key={h}
                    style={{
                      padding: "12px 18px",
                      textAlign: h === "Actions" ? "right" : "left",
                      fontSize: "var(--fs-label)", fontWeight: 600, letterSpacing: "var(--tracking-eyebrow)",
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
                  <td colSpan={5}>
                    <EmptyState
                      icon={Tags}
                      title={term ? "No categories match your search" : "No categories yet"}
                      description={term ? "Try a different keyword." : "Add your first category above."}
                    />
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
                      <td data-label="#" data-hide-sm style={{ padding: "12px 18px", fontSize: "var(--fs-caption)", color: C.textFaint, fontWeight: 400 }}>
                        {index + 1}
                      </td>

                      <td data-label="Category" style={{ padding: "12px 18px" }}>
                        {isEditing ? (
                          <input
                            ref={editInputRef}
                            aria-label={`New name for ${category.name}`}
                            value={editName}
                            maxLength={50}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") saveEdit(category);
                              if (e.key === "Escape") cancelEdit();
                            }}
                            className="field-input w-full max-w-xs"
                          />
                        ) : (
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{
                              width: 28, height: 28, borderRadius: "var(--radius-sm)",
                              background: hasBooks ? C.brandTint : C.bgDeep,
                              border: `1px solid ${hasBooks ? "rgba(249,115,22,0.2)" : C.border}`,
                              display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                            }}>
                              <Tags size={13} color={hasBooks ? C.orange : C.textFaint} />
                            </span>
                            <span style={{ fontSize: "var(--fs-body)", fontWeight: 500, color: C.textPrimary, fontFamily: "var(--font-serif)" }}>
                              {category.name}
                            </span>
                          </div>
                        )}
                      </td>

                      <td data-label="Books" style={{ padding: "12px 18px" }}>
                        <span style={{
                          display: "inline-block",
                          minWidth: 28,
                          padding: "3px 10px",
                          borderRadius: 99,
                          textAlign: "center",
                          fontSize: "var(--fs-caption)",
                          fontWeight: 600,
                          background: hasBooks ? C.brandTint : C.bgDeep,
                          color: hasBooks ? C.orangeDeep : C.textFaint,
                          border: `1px solid ${hasBooks ? "rgba(249,115,22,0.2)" : C.border}`,
                        }}>
                          {category.bookCount ?? 0}
                        </span>
                      </td>

                      <td data-label="Created" data-hide-sm style={{ padding: "12px 18px", fontSize: "var(--fs-caption)", color: C.textMuted, whiteSpace: "nowrap" }}>
                        {formatDate(category.createdAt)}
                      </td>

                      <td data-label="Actions" style={{ padding: "12px 18px", textAlign: "right", whiteSpace: "nowrap" }}>
                        {isEditing ? (
                          <div className="inline-flex gap-1.5">
                            <button type="button" title="Save (Enter)" aria-label="Save new name" disabled={saving} onClick={() => saveEdit(category)} className="btn btn-outline btn-icon btn-sm !text-success">
                              <Check size={16} aria-hidden="true" />
                            </button>
                            <button type="button" title="Cancel (Esc)" aria-label="Cancel renaming" onClick={cancelEdit} className="btn btn-outline btn-icon btn-sm">
                              <X size={16} aria-hidden="true" />
                            </button>
                          </div>
                        ) : isConfirming ? (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="mr-1 text-xs font-semibold text-danger">Delete?</span>
                            <Button variant="danger" size="sm" loading={saving} onClick={() => confirmDelete(category)} aria-label={`Yes, delete ${category.name}`}>Yes</Button>
                            <Button variant="outline" size="sm" onClick={() => setConfirmDeleteId(null)}>No</Button>
                          </div>
                        ) : (
                          <div className="inline-flex gap-1.5">
                            <button type="button" title="Rename" aria-label={`Rename ${category.name}`} onClick={() => startEdit(category)} className="btn btn-outline btn-icon btn-sm !text-brand-strong">
                              <Pencil size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              title={hasBooks ? `Has ${category.bookCount} book${category.bookCount === 1 ? "" : "s"}: move or delete them first` : "Delete"}
                              aria-label={hasBooks ? `${category.name} cannot be deleted while it has books` : `Delete ${category.name}`}
                              disabled={hasBooks}
                              onClick={() => { setEditingId(null); setConfirmDeleteId(category._id); }}
                              className="btn btn-outline btn-icon btn-sm !text-danger disabled:!text-ink-soft"
                            >
                              <Trash2 size={15} aria-hidden="true" />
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
    </div>
  );
};

export default CategoryManagement;
