import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { BookOpenCheck, CalendarClock } from "lucide-react";
import { toggleRecordBookPopup } from "../store/slices/popUpSlice";
import { issueBook } from "../store/slices/borrowSlice";
import { getUsers } from "../store/slices/userSlice";
import Modal from "./Modal";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";
import Spinner from "../components/ui/Spinner";

const MAX_BOOKS = 2; // the server enforces this (controllers/borrowController.js)
const SHOWN = 6;

const matches = (student, words) =>
  [student.name, student.libraryNo, student.email].some((value) => String(value || "").toLowerCase().includes(words));

// Admin gives a book to a student at the library counter
const IssueBookPopup = ({ book }) => {
  const dispatch = useDispatch();
  const { allUsers = [], loading, error: loadError } = useSelector((state) => state.users);

  const [search, setSearch] = useState("");
  const [studentId, setStudentId] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dispatch(getUsers());
  }, [dispatch]);

  const close = () => dispatch(toggleRecordBookPopup());

  const words = search.trim().toLowerCase();
  const students = allUsers.filter((u) => u.role === "user" && u.isActive !== false);
  const found = students.filter((student) => matches(student, words));
  const shown = found.slice(0, SHOWN);
  const chosen = shown.find((student) => student.id === studentId);

  const choose = (id) => {
    setStudentId(id);
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!chosen) {
      // Enter after typing a name picks the one match; a second Enter issues the book
      if (found.length === 1 && found[0].activeBorrows < MAX_BOOKS) choose(found[0].id);
      else setError("Choose the student who is taking the book");
      return;
    }
    setSaving(true);
    const problem = await dispatch(issueBook(book._id, chosen.id));
    setSaving(false);
    if (problem) setError(problem);
    else close();
  };

  return (
    <Modal
      title="Issue Book"
      subtitle={book.title}
      icon={<BookOpenCheck className="h-6 w-6" />}
      onClose={close}
      footer={
        <>
          <Button variant="outline" onClick={close}>Cancel</Button>
          <Button type="submit" form="issue-form" loading={saving}>{saving ? "Issuing…" : "Issue Book"}</Button>
        </>
      }
    >
      <form id="issue-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field
          label="Find the student"
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setStudentId(null);
            setError("");
          }}
          placeholder="Name, Library Number or email"
          autoComplete="off"
        />

        {loading && students.length === 0 ? (
          <Spinner className="py-6" />
        ) : loadError && students.length === 0 ? (
          <p role="alert" className="field-error">{loadError}</p>
        ) : shown.length === 0 ? (
          <p className="m-0 text-sm text-ink-soft" role="status">
            {students.length === 0 ? "There are no students yet. Add them on the User Base page." : "No student matches your search."}
          </p>
        ) : (
          <fieldset className="m-0 border-0 p-0">
            <legend className="sr-only">Students</legend>
            <div className="max-h-56 space-y-2 overflow-y-auto p-0.5">
              {shown.map((student) => {
                const full = student.activeBorrows >= MAX_BOOKS;
                return (
                  <label
                    key={student.id}
                    className={`flex items-center gap-3 rounded-xl border-[1.5px] px-4 py-2.5 ${
                      studentId === student.id ? "border-brand-strong bg-brand-tint" : "border-line bg-white"
                    } ${full ? "cursor-not-allowed bg-cream-deep" : "cursor-pointer"}`}
                  >
                    <input
                      type="radio"
                      name="student"
                      checked={studentId === student.id}
                      disabled={full}
                      onChange={() => choose(student.id)}
                      className="h-4 w-4 shrink-0 accent-brand-strong"
                    />
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-semibold text-ink">{student.name}</span>
                      <span className="block break-words text-xs text-ink-soft">
                        {student.libraryNo ? `No. ${student.libraryNo}` : student.email}
                        {full ? ` · already has ${student.activeBorrows} books` : student.activeBorrows ? ` · has ${student.activeBorrows} book` : ""}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
            {found.length > SHOWN && (
              <p className="field-hint m-0 mt-2">
                Showing {SHOWN} of {found.length} students. Type more to narrow the list.
              </p>
            )}
          </fieldset>
        )}

        {error && <p role="alert" className="field-error m-0">{error}</p>}

        <div className="flex gap-3 rounded-xl border border-orange-200 bg-brand-tint px-4 py-3 text-brand-strong">
          <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="m-0 text-sm font-semibold">Due date is 7 days from today.</p>
            <p className="m-0 mt-0.5 text-xs">Late returns cost ₹2 a day.</p>
          </div>
        </div>
      </form>
    </Modal>
  );
};

export default IssueBookPopup;
