import { API_BASE } from "../config.js";
import axios from "../api/http.js";
import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Sparkles, BookOpen, Wand2, CheckCircle2, XCircle, Info } from "lucide-react";

import PageHeader from "./ui/PageHeader";

import { C } from "../constants/theme";
import Button from "./ui/Button";
import Field from "./ui/Field";
import EmptyState from "./ui/EmptyState";
const GENRES = ["Fiction", "Non-Fiction", "Self-Help", "Technology", "Science", "History", "Biography"];

const AIRecommendations = () => {
  const role = useSelector((state) => state.auth.user?.role);
  const [selectedGenres, setSelectedGenres] = useState([]);
  const [userInput, setUserInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [error, setError] = useState("");

  // False once the server says no AI service is configured; unknown counts as available
  const [isSetUp, setIsSetUp] = useState(true);

  useEffect(() => {
    let current = true;
    axios
      .get(`${API_BASE}/ai/status`)
      .then(({ data }) => current && setIsSetUp(data.available))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);

  const toggleGenre = (genre) => {
    setSelectedGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const getRecommendations = async (event) => {
    event.preventDefault();
    if (loading || !isSetUp) return;
    if (!userInput.trim() && selectedGenres.length === 0) {
      setError("Please describe what you're looking for or select at least one genre.");
      return;
    }
    setLoading(true);
    setError("");
    setRecommendations([]);

    try {
      const { data } = await axios.post(`${API_BASE}/ai/recommend`, { genres: selectedGenres, userInput });
      setRecommendations(data.recommendations);
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const matchColor = (match) => {
    if (match >= 90) return C.success;
    if (match >= 80) return C.orange;
    return C.info;
  };

  const matchBg = (match) => {
    if (match >= 90) return C.successTint;
    if (match >= 80) return C.brandTint;
    return C.infoTint;
  };

  const matchBorder = (match) => {
    if (match >= 90) return C.successLine;
    if (match >= 80) return "rgba(249,115,22,0.2)";
    return "#c7d2fe";
  };

  return (
    <div className="page min-h-full bg-cream">
      {/* ── Page header ── */}
      <PageHeader
        eyebrow={role === "admin" ? "Admin" : "Student"}
        title="Book Recommendations"
        subtitle="Tell the AI what you enjoy. It suggests books and shows which ones the library has."
      />

      {!isSetUp && (
        <div role="status" className="mb-5 flex gap-3 rounded-xl border border-orange-200 bg-brand-tint px-4 py-3 text-brand-strong">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="m-0 text-sm">
            <strong>AI recommendations are not set up yet.</strong> Meanwhile, you can search all books on the Catalog page.
          </p>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[320px_1fr]">
        {/* ── Input panel ── */}
        <form
          onSubmit={getRecommendations}
          noValidate
          style={{
            background: C.bgCard,
            border: `1.5px solid ${C.border}`,
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--shadow-soft)",
            padding: "22px 20px",
            display: "flex",
            flexDirection: "column",
            gap: 20,
          }}
        >
          {/* Genres */}
          <div>
            <p id="genres-label" style={{ fontSize: "var(--fs-label)", fontWeight: 600, letterSpacing: "var(--tracking-eyebrow)", textTransform: "uppercase", color: C.textFaint, margin: "0 0 12px" }}>
              Genres you enjoy
            </p>
            <div role="group" aria-labelledby="genres-label" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {GENRES.map((genre) => {
                const active = selectedGenres.includes(genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleGenre(genre)}
                    className={`inline-flex min-h-10 items-center rounded-lg border-[1.5px] px-3.5 text-[length:var(--fs-small)] font-semibold transition-colors max-md:min-h-11 ${
                      active ? "border-dark bg-dark text-white" : "border-line bg-cream-deep text-ink-soft hover:border-brand-strong hover:text-ink"
                    }`}
                  >
                    {genre}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Divider */}
          <div style={{ height: 1, background: C.border }} />

          {/* Textarea */}
          <Field
            label="What are you looking for?"
            as="textarea"
            rows={5}
            maxLength={500}
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            placeholder="e.g. Something motivating about productivity, similar to Atomic Habits..."
          />

          {/* Error */}
          {error && (
            <div role="alert" style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "10px 12px", background: C.dangerTint, border: `1px solid ${C.dangerLine}`, borderRadius: "var(--radius-sm)" }}>
              <XCircle size={13} color={C.dangerBright} style={{ flexShrink: 0, marginTop: 1 }} />
              <p style={{ fontSize: "var(--fs-caption)", color: C.red, margin: 0, lineHeight: 1.5 }}>{error}</p>
            </div>
          )}

          {/* CTA */}
          <Button type="submit" size="lg" block icon={Sparkles} loading={loading} disabled={!isSetUp}>
            {loading ? "Analyzing preferences…" : "Get AI Recommendations"}
          </Button>
        </form>

        {/* ── Results panel ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>

          {/* Loading state */}
          {loading && (
            <div
              role="status"
              style={{
                background: C.bgCard,
                border: `1.5px solid ${C.border}`,
                borderRadius: "var(--radius-lg)",
                boxShadow: "var(--shadow-soft)",
                padding: "60px 20px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
              }}
            >
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: "var(--radius-md)",
                  background: `linear-gradient(135deg, ${C.orange}, ${C.orangeDeep})`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 4px 14px rgba(249,115,22,0.3)",
                  animation: "breathe 1.6s ease-in-out infinite",
                }}
              >
                <Wand2 size={16} color="#fff" />
              </div>
              <div style={{ textAlign: "center" }}>
                <p style={{ fontSize: "var(--fs-body)", fontWeight: 600, color: C.textPrimary, margin: 0, fontFamily: "var(--font-serif)" }}>
                  AI is analyzing your preferences…
                </p>
                <p style={{ fontSize: "var(--fs-caption)", color: C.textMuted, margin: "5px 0 0" }}>
                  Finding the best matches from your library
                </p>
              </div>
              <div style={{ display: "flex", gap: 5 }}>
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: C.orange,
                      display: "inline-block",
                      animation: `dot-bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Empty state */}
          {recommendations.length === 0 && !loading && (
            <div className="card border-dashed">
              <EmptyState
                icon={BookOpen}
                title="Your recommendations will appear here"
                description="Select genres or describe what you enjoy, then click the button."
              />
            </div>
          )}

          {/* Recommendation cards */}
          {recommendations.map((book, index) => (
            <div
              key={index}
              style={{
                background: C.bgCard,
                border: `1.5px solid ${C.border}`,
                borderRadius: "var(--radius-lg)",
                boxShadow: "0 2px 12px rgba(0,0,0,0.04)",
                padding: "18px 20px",
                display: "flex",
                gap: 16,
                alignItems: "flex-start",
                transition: "all 0.2s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow = "0 6px 24px rgba(0,0,0,0.08)";
                e.currentTarget.style.borderColor = "#c4a882";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow = "0 2px 12px rgba(0,0,0,0.04)";
                e.currentTarget.style.borderColor = C.border;
              }}
            >
              {/* Index badge */}
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "var(--radius-sm)",
                  background: C.dark,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
                }}
              >
                <span style={{ color: "#fff", fontSize: "var(--fs-small)", fontWeight: 600, fontFamily: "var(--font-serif)" }}>
                  {index + 1}
                </span>
              </div>

              {/* Content */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ fontSize: "var(--fs-body)", fontWeight: 700, color: C.textPrimary, margin: 0, fontFamily: "var(--font-serif)" }}>
                      {book.title}
                    </p>
                    <p style={{ fontSize: "var(--fs-caption)", color: C.textMuted, margin: "3px 0 0" }}>
                      by {book.author}
                    </p>
                  </div>

                  {/* Badges */}
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                    {/* Match % */}
                    <span
                      style={{
                        padding: "4px 10px",
                        background: matchBg(book.match),
                        border: `1px solid ${matchBorder(book.match)}`,
                        borderRadius: "var(--radius-sm)",
                        fontSize: "var(--fs-caption)",
                        fontWeight: 600,
                        color: matchColor(book.match),
                        whiteSpace: "nowrap",
                      }}
                    >
                      {book.match}% match
                    </span>

                    {/* Availability */}
                    {book.available ? (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "4px 10px",
                          background: C.successTint,
                          color: C.success,
                          border: `1px solid ${C.successLine}`,
                          borderRadius: "var(--radius-sm)",
                          fontSize: "var(--fs-label)",
                          fontWeight: 600,
                          letterSpacing: "var(--tracking-label)",
                          textTransform: "uppercase",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <CheckCircle2 size={9} color={C.success} />
                        Available
                      </span>
                    ) : (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "4px 10px",
                          background: C.bgDeep,
                          color: C.textMuted,
                          border: `1px solid ${C.border}`,
                          borderRadius: "var(--radius-sm)",
                          fontSize: "var(--fs-label)",
                          fontWeight: 600,
                          letterSpacing: "var(--tracking-label)",
                          textTransform: "uppercase",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <XCircle size={9} color={C.textFaint} />
                        {book.inLibrary ? "All copies out" : "Not in library"}
                      </span>
                    )}
                  </div>
                </div>

                {/* Reason */}
                <p style={{ fontSize: "var(--fs-small)", color: C.textMuted, margin: "10px 0 10px", lineHeight: 1.65 }}>
                  {book.reason}
                </p>

                {/* Category tag */}
                <span
                  style={{
                    display: "inline-block",
                    padding: "4px 10px",
                    background: C.bgDeep,
                    border: `1px solid ${C.border}`,
                    borderRadius: 6,
                    fontSize: "var(--fs-label)",
                    fontWeight: 600,
                    letterSpacing: "var(--tracking-eyebrow)",
                    textTransform: "uppercase",
                    color: C.textFaint,
                  }}
                >
                  {book.category}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        @keyframes breathe {
          0%, 100% { transform: scale(1); box-shadow: 0 4px 14px rgba(249,115,22,0.3); }
          50% { transform: scale(1.08); box-shadow: 0 6px 20px rgba(249,115,22,0.45); }
        }
        @keyframes dot-bounce {
          0%, 100% { transform: translateY(0); opacity: 0.4; }
          50% { transform: translateY(-5px); opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export default AIRecommendations;