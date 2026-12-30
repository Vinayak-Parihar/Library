import React, { useState } from "react";
import { toast } from "react-hot-toast";
import { Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import Modal from "./Modal";
import { commitImport, fetchImport, fetchImportTemplate, fetchImports, previewImport } from "../api/students";
import Spinner from "../components/ui/Spinner";

const SHOWN_ROWS = 200;
const TABS = [
  ["ready", "Ready"],
  ["imported", "Imported"],
  ["failed", "Failed"],
  ["duplicate", "Duplicate"],
];
const PROBLEM_COLUMNS = [
  ["SR.NO", (r) => r.serial],
  ["LIB.NO", (r) => r.original?.libraryNo],
  ["FULL NAME", (r) => r.original?.name],
  ["COURSE", (r) => r.original?.course],
  ["CLASS", (r) => r.original?.className],
  ["DOB", (r) => r.original?.dob],
  ["GENDER", (r) => r.original?.gender],
  ["B-GROUP", (r) => r.original?.bloodGroup],
  ["MOB. NO", (r) => r.original?.mobile],
  ["ADDRESS", (r) => r.original?.address],
  ["EMAIL", (r) => r.original?.email],
  ["ROW", (r) => r.row],
  ["PROBLEM", (r) => r.errors.join("; ")],
];

const primaryButton = "btn btn-primary btn-sm";
const plainButton = "btn btn-outline btn-sm";

const saveFile = (blob, name) => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
};

// Quoted CSV; a leading =, @, + or - could be run as a formula by Excel
const csvCell = (value) => {
  let text = String(value ?? "");
  if (/^[=@\t\r]/.test(text) || (/^[+-]/.test(text) && !/^[+-]?[\d\s]+$/.test(text))) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

const message = (error, fallback) => error.response?.data?.message || fallback;

const Results = ({ batch, busy, onImport, onBack }) => {
  const count = (status) => batch.rows.filter((r) => r.status === status).length;
  const [tab, setTab] = useState(batch.status === "completed" ? "imported" : "ready");
  const rows = batch.rows.filter((r) => r.status === tab);
  const problems = batch.rows.filter((r) => r.status === "failed" || r.status === "duplicate");
  const warned = batch.rows.filter((r) => r.status === "ready" && r.warnings?.length).length;

  const downloadProblems = () => {
    const lines = [
      PROBLEM_COLUMNS.map(([title]) => csvCell(title)).join(","),
      ...problems.map((row) => PROBLEM_COLUMNS.map(([, read]) => csvCell(read(row))).join(",")),
    ];
    saveFile(new Blob([`\ufeff${lines.join("\r\n")}`], { type: "text/csv" }), `import-${batch.id}-problems.csv`);
  };

  return (
    <div>
      <p className="text-xs text-ink-soft mb-3 break-all">
        <span className="font-bold text-ink">{batch.fileName}</span> · {batch.totalRows} rows
        {batch.status !== "completed" && " · nothing has been imported yet"}
      </p>

      <div className="flex flex-wrap gap-2 mb-3">
        {TABS.filter(([key]) => (batch.status === "completed" ? key !== "ready" : key !== "imported")).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-full text-xs font-semibold border ${
              tab === key ? "bg-orange-500 border-orange-500 text-white" : "border-line text-ink-strong"
            }`}
          >
            {label} ({count(key)})
          </button>
        ))}
      </div>

      {tab === "ready" && warned > 0 && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mb-3">
          {warned} ready row{warned === 1 ? " has" : "s have"} a warning. They can be imported and corrected later.
        </p>
      )}

      <div className="border border-line rounded-xl overflow-auto max-h-[40vh]">
        <table className="w-full text-left text-xs">
          <thead className="bg-cream sticky top-0 text-ink-soft uppercase tracking-[0.06em] text-[11px]">
            <tr>
              {["Row", "Lib No", "Name", "Email", tab === "ready" || tab === "imported" ? "Warnings" : "Problem"].map((h) => (
                <th key={h} className="px-3 py-2">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, SHOWN_ROWS).map((r) => (
              <tr key={r.row} className="border-t border-line align-top">
                <td className="px-3 py-2 text-ink-soft">{r.row}</td>
                <td className="px-3 py-2 font-bold text-ink">{r.values.libraryNo || "—"}</td>
                <td className="px-3 py-2 text-ink-strong">{r.values.name || "—"}</td>
                <td className="px-3 py-2 text-ink-soft break-all">{r.values.email || "—"}</td>
                <td className={`px-3 py-2 ${r.errors.length ? "text-red-700" : "text-amber-700"}`}>
                  {(r.errors.length ? r.errors : r.warnings || []).join("; ")}
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr><td colSpan={5} className="px-3 py-8 text-center text-ink-soft">No rows here</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {rows.length > SHOWN_ROWS && (
        <p className="text-[12px] text-ink-soft mt-2">
          Showing the first {SHOWN_ROWS} of {rows.length}.{" "}
          {tab === "failed" || tab === "duplicate" ? "Download the problem rows to see them all." : ""}
        </p>
      )}

      <div className="flex flex-wrap gap-2 mt-5 justify-end">
        <button type="button" onClick={onBack} className={plainButton}>Back</button>
        {problems.length > 0 && (
          <button type="button" onClick={downloadProblems} className={plainButton}>
            <Download className="w-4 h-4" /> Problem rows
          </button>
        )}
        {batch.status !== "completed" && (
          <button type="button" onClick={onImport} disabled={busy || count("ready") === 0} className={primaryButton}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            Import {count("ready")} student{count("ready") === 1 ? "" : "s"}
          </button>
        )}
      </div>
      {batch.status === "completed" && (
        <p className="text-xs text-ink-soft mt-4">
          New students cannot sign in yet. Close this window and use “Send invites” to email their password links.
        </p>
      )}
    </div>
  );
};

// Upload a student file, check the result, then import. Also shows past imports.
const ImportStudentsPopup = ({ onClose, onImported }) => {
  const [view, setView] = useState("upload"); // "upload" | "history"
  const [file, setFile] = useState(null);
  const [batch, setBatch] = useState(null);
  const [history, setHistory] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (action, fallback) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      toast.error(message(error, fallback));
    } finally {
      setBusy(false);
    }
  };

  const check = (e) => {
    e.preventDefault();
    if (!file) return;
    run(async () => setBatch((await previewImport(file)).batch), "Could not read the file");
  };

  const doImport = () =>
    run(async () => {
      const data = await commitImport(batch.id);
      setBatch(data.batch);
      toast.success(data.message);
      onImported();
    }, "Import failed");

  const showHistory = () => {
    setView("history");
    setBatch(null);
    run(async () => setHistory((await fetchImports()).batches), "Could not load the history");
  };

  const open = (id) => run(async () => setBatch((await fetchImport(id)).batch), "Could not open that import");

  const template = () =>
    run(async () => saveFile(await fetchImportTemplate(), "student-import-template.csv"), "Could not download");

  return (
    <Modal
      title="Import Students"
      subtitle="Excel (.xlsx), CSV or the college student report"
      icon={<FileSpreadsheet className="w-6 h-6" />}
      onClose={onClose}
      size="xl"
      dismissOnBackdrop
    >
      <div className="flex gap-5 border-b border-line mb-5">
        {[
          ["upload", "Upload", () => { setView("upload"); setBatch(null); }],
          ["history", "History", showHistory],
        ].map(([key, label, onClick]) => (
          <button
            key={key}
            type="button"
            onClick={onClick}
            className={`pb-2 text-xs font-semibold uppercase tracking-[0.1em] border-b-2 ${
              view === key ? "border-orange-500 text-ink" : "border-transparent text-ink-soft"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {batch ? (
        <Results key={`${batch.id}-${batch.status}`} batch={batch} busy={busy} onImport={doImport} onBack={() => setBatch(null)} />
      ) : view === "upload" ? (
        <form onSubmit={check} className="space-y-4">
          <p className="text-sm text-ink-strong">
            Columns: LIB.NO, FULL NAME, COURSE, CLASS, DOB, GENDER, B-GROUP, MOB. NO, ADDRESS, EMAIL. Up to 5,000 rows
            and 5 MB. You see a preview first; nothing is saved until you confirm.
          </p>
          <input
            type="file"
            aria-label="Choose a student file (.xlsx, .csv or .xls)"
            accept=".xlsx,.csv,.xls"
            onChange={(e) => setFile(e.target.files[0] || null)}
            className="block w-full text-sm text-ink-strong border border-dashed border-line rounded-xl p-4"
          />
          <div className="flex flex-wrap gap-2 justify-end">
            <button type="button" onClick={template} disabled={busy} className={plainButton}>
              <Download className="w-4 h-4" /> Template
            </button>
            <button type="submit" disabled={busy || !file} className={primaryButton}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Check file
            </button>
          </div>
        </form>
      ) : !history ? (
        <Spinner className="py-10" />
      ) : history.length === 0 ? (
        <p className="text-sm text-ink-soft text-center py-10">No imports yet</p>
      ) : (
        <ul className="divide-y divide-line max-h-[50vh] overflow-auto">
          {history.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink truncate">{item.fileName}</p>
                <p className="text-xs text-ink-soft">
                  {new Date(item.createdAt).toLocaleString("en-IN")} · {item.adminName || "—"} ·{" "}
                  {item.status === "completed"
                    ? `${item.importedCount} imported, ${item.failedCount} failed, ${item.duplicateCount} duplicate`
                    : `preview only, ${item.readyCount} ready, not imported`}
                </p>
              </div>
              <button type="button" onClick={() => open(item.id)} disabled={busy} className={plainButton}>View</button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
};

export default ImportStudentsPopup;
