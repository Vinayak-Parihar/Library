import React, { useEffect, useState, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import { logoutUser } from "../store/slices/authSlice";
import { Bell, LogOut, User, Trash2, ScanLine } from "lucide-react";
import toast from "react-hot-toast";
import ScanModal from "../components/ScanModal";
import InstallMenuItem from "../components/InstallMenuItem";
import { canUseCamera } from "../api/library";
import { useNavigate } from "react-router-dom";
import ProfilePopup from "../popups/ProfilePopup";
import { fetchNotifications, markAllNotificationsRead, deleteNotification } from "../store/slices/notificationSlice";
import { COLLEGE_NAME } from "../constants/college";

const typeStyles = {
  book_added:    { dot: "#10b981", label: "Added",    bg: "#f0fdf4", text: "#065f46" },
  book_deleted:  { dot: "#ef4444", label: "Deleted",  bg: "#fef2f2", text: "#991b1b" },
  book_borrowed: { dot: "#3b82f6", label: "Borrowed", bg: "#eff6ff", text: "#1e40af" },
  book_returned: { dot: "#8b5cf6", label: "Returned", bg: "#f5f3ff", text: "#5b21b6" },
  profile_request: { dot: "#f59e0b", label: "Request", bg: "#fffbeb", text: "#92400e" },
  overdue:       { dot: "#f97316", label: "Overdue",  bg: "#fff7ed", text: "#9a3412" },
};

const Header = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const { notifications, unreadCount, loading } = useSelector((state) => state.notifications);

  const [scrolled, setScrolled] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profilePopupOpen, setProfilePopupOpen] = useState(false);

  const [scanning, setScanning] = useState(false);
  const profileRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => { dispatch(fetchNotifications()); }, [dispatch]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const openScanner = () => {
    setNotifOpen(false);
    setProfileOpen(false);
    if (canUseCamera()) setScanning(true);
    else toast.error("Scanning here needs a secure https:// address. Use your phone's camera on the door QR code instead.");
  };

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate("/login");
  };

  const initials = user?.name
    ? user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "?";

  // Inline styles matching landing/login page
  const styles = {
    header: {
      position: "sticky",
      top: 0,
      zIndex: 42, // above the menu-button row (40), below the side menu and its backdrop (45, 50)
      fontFamily: "'Georgia', serif",
      background: scrolled ? "rgba(250,246,240,0.98)" : "rgba(250,246,240,0.92)",
      backdropFilter: "blur(20px)",
      boxShadow: scrolled
        ? "0 1px 0 0 #e8ddd0, 0 4px 24px -4px rgba(0,0,0,0.06)"
        : "0 1px 0 0 #e8ddd0",
      transition: "all 0.4s ease",
    },
    accentBar: {
      height: 3,
      background: "linear-gradient(90deg, #f97316, #ea580c 40%, #c2410c)",
    },
    inner: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      height: 64,
    },
    rightSection: {
      display: "flex",
      alignItems: "center",
      gap: 6,
      flexShrink: 0,
    },
    iconBtn: (active) => ({
      position: "relative",
      width: 42,
      height: 42,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 10,
      border: "none",
      cursor: "pointer",
      background: active ? "#fff7ed" : "transparent",
      color: active ? "#f97316" : "#4a3728",
      transition: "all 0.2s ease",
    }),
    notifBadge: {
      position: "absolute",
      top: 1,
      right: 0,
      minWidth: 19,
      height: 19,
      padding: "0 4px",
      border: "2px solid #faf6f0",
      background: "#f97316",
      borderRadius: 10,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: 10,
      fontWeight: 800,
      color: "#fff",
      fontFamily: "system-ui, sans-serif",
      boxShadow: "0 2px 6px rgba(249,115,22,0.4)",
    },
    // Dropdown styles
    dropdown: {
      position: "absolute",
      right: 0,
      top: "calc(100% + 8px)",
      background: "#faf6f0",
      border: "1.5px solid #e8ddd0",
      borderRadius: 16,
      boxShadow: "0 20px 60px rgba(0,0,0,0.12)",
      zIndex: 999,
      overflow: "hidden",
    },
    notifHeader: {
      padding: "14px 16px",
      borderBottom: "1px solid #e8ddd0",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      background: "#f5ede0",
    },
    profileHeader: {
      padding: "20px 16px",
      background: "#1a1612",
      position: "relative",
      overflow: "hidden",
    },
  };

  return (
    <>
      <header style={styles.header}>
        {/* Accent line */}
        <div style={styles.accentBar} />

        <div style={styles.inner} className="px-3 lg:px-8">

          {/* ── LEFT ── */}
          <p className="m-0 flex-1 min-w-0 pr-3 text-[11px] sm:text-[13px] lg:text-base font-extrabold leading-snug text-[#1a1612]">
            {COLLEGE_NAME}
          </p>

          {/* ── RIGHT ── */}
          <div style={styles.rightSection}>

            {/* Students: scan the library door QR code from any page */}
            {user?.role === "user" && (
              <button
                type="button"
                onClick={openScanner}
                aria-label="Scan library QR code"
                title="Scan library QR code"
                style={styles.iconBtn(false)}
                onMouseEnter={e => e.currentTarget.style.background = "#f5ede0"}
                onMouseLeave={e => e.currentTarget.style.background = "transparent"}
              >
                <ScanLine size={24} />
              </button>
            )}

            {/* Notifications */}
            <div className="static sm:relative" ref={notifRef}>
              <button
                onClick={() => { setNotifOpen(!notifOpen); setProfileOpen(false); }}
                aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
                style={styles.iconBtn(notifOpen)}
                onMouseEnter={e => { if (!notifOpen) e.currentTarget.style.background = "#f5ede0"; }}
                onMouseLeave={e => { if (!notifOpen) e.currentTarget.style.background = "transparent"; }}
              >
                <Bell size={24} />
                {unreadCount > 0 && (
                  <span style={styles.notifBadge}>
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="right-3 sm:right-0 w-[calc(100%-24px)] max-w-[340px] sm:w-[340px]" style={{ ...styles.dropdown, right: undefined }}>
                  <div style={styles.notifHeader}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <p style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase", color: "#2d1f0e", margin: 0, fontFamily: "system-ui" }}>
                        Notifications
                      </p>
                      {unreadCount > 0 && (
                        <span style={{ padding: "2px 8px", background: "#f97316", color: "#fff", borderRadius: 10, fontSize: 9, fontWeight: 800, fontFamily: "system-ui" }}>
                          {unreadCount}
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={() => dispatch(markAllNotificationsRead())}
                        style={{ fontSize: 10, color: "#f97316", background: "none", border: "none", cursor: "pointer", fontWeight: 700, fontFamily: "system-ui" }}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div style={{ maxHeight: 320, overflowY: "auto" }}>
                    {loading ? (
                      <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
                        <div style={{ width: 20, height: 20, border: "2px solid #e8ddd0", borderTopColor: "#f97316", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
                      </div>
                    ) : notifications.length === 0 ? (
                      <div style={{ padding: 40, textAlign: "center" }}>
                        <div style={{ width: 48, height: 48, background: "#f5ede0", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
                          <Bell size={20} color="#c4a882" />
                        </div>
                        <p style={{ fontSize: 11, color: "#a89070", fontFamily: "system-ui", margin: 0 }}>All caught up</p>
                        <p style={{ fontSize: 10, color: "#c4a882", fontFamily: "system-ui", margin: "4px 0 0" }}>No new notifications</p>
                      </div>
                    ) : (
                      notifications.map((notif) => {
                        const s = typeStyles[notif.type] || { dot: "#9ca3af", bg: "#f9fafb", text: "#374151" };
                        return (
                          <div
                            key={notif._id}
                            style={{
                              display: "flex",
                              alignItems: "flex-start",
                              gap: 12,
                              padding: "12px 16px",
                              background: !notif.read ? "#fff7ed" : "transparent",
                              borderBottom: "1px solid #f0e8d8",
                              transition: "background 0.15s",
                            }}
                            onMouseEnter={e => { if (notif.read) e.currentTarget.style.background = "#faf0e6"; }}
                            onMouseLeave={e => { if (notif.read) e.currentTarget.style.background = "transparent"; }}
                          >
                            <div style={{ marginTop: 2, width: 24, height: 24, borderRadius: 8, background: s.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                              <span style={{ width: 8, height: 8, borderRadius: "50%", background: s.dot, display: "block" }} />
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p style={{ fontSize: 12, color: "#2d1f0e", margin: 0, lineHeight: 1.5, fontFamily: "system-ui" }}>{notif.message}</p>
                              <p style={{ fontSize: 10, color: "#a89070", margin: "4px 0 0", fontFamily: "system-ui" }}>
                                {new Date(notif.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                              </p>
                            </div>
                            {!notif.read && <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#f97316", flexShrink: 0, marginTop: 4 }} />}
                            <button
                              onClick={() => dispatch(deleteNotification(notif._id))}
                              style={{ background: "none", border: "none", cursor: "pointer", color: "#d4c4b0", padding: 2, borderRadius: 4, display: "flex", flexShrink: 0, transition: "color 0.15s" }}
                              onMouseEnter={e => e.currentTarget.style.color = "#ef4444"}
                              onMouseLeave={e => e.currentTarget.style.color = "#d4c4b0"}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div style={{ padding: "10px 16px", borderTop: "1px solid #e8ddd0", background: "#f5ede0" }}>
                    <button
                      onClick={() => dispatch(fetchNotifications())}
                      style={{ width: "100%", fontSize: 10, color: "#a89070", background: "none", border: "none", cursor: "pointer", fontFamily: "system-ui", fontWeight: 600 }}
                      onMouseEnter={e => e.currentTarget.style.color = "#2d1f0e"}
                      onMouseLeave={e => e.currentTarget.style.color = "#a89070"}
                    >
                      Refresh
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Profile */}
            <div style={{ position: "relative" }} ref={profileRef}>
              <button
                onClick={() => { setProfileOpen(!profileOpen); setNotifOpen(false); }}
                aria-label="Account menu"
                aria-expanded={profileOpen}
                style={{
                  display: "flex",
                  padding: 4,
                  borderRadius: 10,
                  border: "none",
                  background: profileOpen ? "#f5ede0" : "transparent",
                  cursor: "pointer",
                  transition: "background 0.2s",
                }}
                onMouseEnter={e => { if (!profileOpen) e.currentTarget.style.background = "#f5ede0"; }}
                onMouseLeave={e => { if (!profileOpen) e.currentTarget.style.background = "transparent"; }}
              >
                <div style={{ width: 34, height: 34, borderRadius: 10, overflow: "hidden", flexShrink: 0, border: "2px solid #e8ddd0", boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }}>
                  {user?.avatar?.url ? (
                    <img src={user.avatar.url} alt="Profile" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg, #f97316, #ea580c)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <span style={{ color: "#fff", fontSize: 11, fontWeight: 800, fontFamily: "system-ui" }}>{initials}</span>
                    </div>
                  )}
                </div>
              </button>

              {profileOpen && (
                <div style={{ ...styles.dropdown, width: 240 }}>
                  {/* Profile header */}
                  <div style={styles.profileHeader}>
                    <div style={{
                      position: "absolute", top: -20, right: -20, width: 80, height: 80,
                      background: "rgba(249,115,22,0.12)", borderRadius: "50%",
                    }} />
                    <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{ width: 44, height: 44, borderRadius: 12, overflow: "hidden", border: "2px solid rgba(255,255,255,0.15)", flexShrink: 0 }}>
                        {user?.avatar?.url ? (
                          <img src={user.avatar.url} alt="Profile" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                          <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg, #f97316, #c2410c)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <span style={{ color: "#fff", fontSize: 13, fontWeight: 800 }}>{initials}</span>
                          </div>
                        )}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <p style={{ color: "#fff", fontSize: 13, fontWeight: 700, margin: 0, fontFamily: "'Georgia', serif", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {user?.name}
                        </p>
                        <p style={{ color: "#e8ddd0", fontSize: 11, margin: "3px 0 0", fontFamily: "system-ui", lineHeight: 1.4, overflowWrap: "anywhere" }}>
                          {user?.email}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Menu items */}
                  <div style={{ padding: 6 }}>
                    {[
                      { icon: User, label: "View profile", action: () => { setProfilePopupOpen(true); setProfileOpen(false); } },
                    ].map(({ icon: Icon, label, action }) => (
                      <button
                        key={label}
                        onClick={action}
                        style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 10, border: "none", background: "transparent", cursor: "pointer", transition: "background 0.15s", fontFamily: "system-ui" }}
                        onMouseEnter={e => e.currentTarget.style.background = "#f5ede0"}
                        onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                      >
                        <div style={{ width: 26, height: 26, borderRadius: 8, background: "#f0e8d8", display: "flex", alignItems: "center", justifyContent: "center", transition: "background 0.15s" }}>
                          <Icon size={12} color="#a89070" />
                        </div>
                        <span style={{ fontSize: 12, fontWeight: 600, color: "#4a3728" }}>{label}</span>
                      </button>
                    ))}
                    {/* The installed app is the scanner, so only students get it */}
                    {user?.role === "user" && <InstallMenuItem onInstall={() => setProfileOpen(false)} />}
                  </div>

                  <div style={{ padding: 6, borderTop: "1px solid #e8ddd0" }}>
                    <button
                      onClick={handleLogout}
                      style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 10, border: "none", background: "transparent", cursor: "pointer", transition: "background 0.15s", fontFamily: "system-ui" }}
                      onMouseEnter={e => e.currentTarget.style.background = "#fef2f2"}
                      onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                    >
                      <div style={{ width: 26, height: 26, borderRadius: 8, background: "#fef2f2", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <LogOut size={12} color="#ef4444" />
                      </div>
                      <span style={{ fontSize: 12, fontWeight: 600, color: "#ef4444" }}>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>
      </header>

      {scanning && <ScanModal onClose={() => setScanning(false)} />}
      {profilePopupOpen && <ProfilePopup onClose={() => setProfilePopupOpen(false)} />}
    </>
  );
};

export default Header;