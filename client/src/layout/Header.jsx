import React, { useEffect, useId, useRef, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { logoutUser } from "../store/slices/authSlice";
import { Bell, LogOut, User, Trash2, ScanLine, Menu } from "lucide-react";
import toast from "react-hot-toast";
import ScanModal from "../components/ScanModal";
import InstallMenuItem from "../components/InstallMenuItem";
import { canUseCamera } from "../api/library";
import { useNavigate } from "react-router-dom";
import ProfilePopup from "../popups/ProfilePopup";
import { fetchNotifications, markAllNotificationsRead, deleteNotification } from "../store/slices/notificationSlice";
import { COLLEGE_NAME } from "../constants/college";

const TYPE_STYLES = {
  book_added: { dot: "bg-emerald-500", tint: "bg-success-tint" },
  book_deleted: { dot: "bg-red-500", tint: "bg-danger-tint" },
  book_borrowed: { dot: "bg-blue-500", tint: "bg-blue-50" },
  book_returned: { dot: "bg-violet-500", tint: "bg-violet-50" },
  profile_request: { dot: "bg-amber-500", tint: "bg-amber-50" },
  overdue: { dot: "bg-brand", tint: "bg-brand-tint" },
};
const OTHER_TYPE = { dot: "bg-gray-400", tint: "bg-gray-50" };

const iconButton = "relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border-0 transition-colors";
const dropdown = "absolute top-[calc(100%+8px)] z-[999] overflow-hidden rounded-2xl border-[1.5px] border-line bg-cream shadow-[var(--shadow-pop)]";
const menuItem = "flex w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 bg-transparent px-3 py-[9px] text-left font-sans max-md:min-h-11";

// onMenuClick / menuOpen: phones only, they open and close the side menu from the header itself
const Header = ({ onMenuClick, menuOpen = false }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const { notifications, unreadCount, loading } = useSelector((state) => state.notifications);

  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(null); // "profile", "notifications" or nothing
  const [profilePopupOpen, setProfilePopupOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const profileRef = useRef(null);
  const profileButton = useRef(null);
  const menuRef = useRef(null);
  const notifRef = useRef(null);
  const notifButton = useRef(null);
  const panelRef = useRef(null);
  const startAt = useRef("first"); // which menu item gets focus when the menu opens
  const menuId = useId();
  const panelId = useId();

  const profileOpen = open === "profile";
  const notifOpen = open === "notifications";

  useEffect(() => { dispatch(fetchNotifications()); }, [dispatch]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const menuItems = () => [...(menuRef.current?.querySelectorAll('[role="menuitem"]') ?? [])];

  // Focus moves into whatever has just opened
  useEffect(() => {
    if (open === "profile") {
      const items = menuItems();
      items[startAt.current === "last" ? items.length - 1 : 0]?.focus();
    }
    if (open === "notifications") panelRef.current?.focus();
  }, [open]);

  // A click or tap outside closes whichever is open
  useEffect(() => {
    if (!open) return undefined;
    const box = open === "profile" ? profileRef : notifRef;
    const handlePointer = (event) => {
      if (!box.current?.contains(event.target)) setOpen(null);
    };
    document.addEventListener("pointerdown", handlePointer);
    return () => document.removeEventListener("pointerdown", handlePointer);
  }, [open]);

  const close = (button) => {
    button.current?.focus();
    setOpen(null);
  };

  const toggleProfile = () => {
    startAt.current = "first";
    setOpen(profileOpen ? null : "profile");
  };

  const onProfileButtonKey = (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    startAt.current = event.key === "ArrowUp" ? "last" : "first";
    if (profileOpen) {
      const items = menuItems();
      items[startAt.current === "last" ? items.length - 1 : 0]?.focus();
    } else setOpen("profile");
  };

  // Enter and Space activate the item: they are real buttons
  const onMenuKey = (event) => {
    const items = menuItems();
    const at = items.indexOf(document.activeElement);
    const next = {
      ArrowDown: (at + 1) % items.length,
      ArrowUp: (at - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }[event.key];
    if (next !== undefined) {
      event.preventDefault();
      items[next]?.focus();
    } else if (event.key === "Tab") {
      close(profileButton); // the Tab itself then moves on from the menu button
    }
  };

  const onEscape = (event, button) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    close(button);
  };

  // Tabbing out of an open panel closes it
  const closeOnBlur = (event) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(null);
  };

  const openScanner = () => {
    setOpen(null);
    if (canUseCamera()) setScanning(true);
    else toast.error("Scanning here needs a secure https:// address. Use your phone's camera on the door QR code instead.");
  };

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate("/login");
  };

  // These buttons disappear once used, so focus stays in the panel
  const fromPanel = (action) => {
    panelRef.current?.focus();
    dispatch(action);
  };

  const initials = user?.name
    ? user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "?";

  const avatar = (textSize) =>
    user?.avatar?.url ? (
      <img src={user.avatar.url} alt="" className="h-full w-full object-cover" />
    ) : (
      <span className={`flex h-full w-full items-center justify-center bg-brand-strong font-sans font-semibold text-white ${textSize}`}>
        {initials}
      </span>
    );

  return (
    <>
      {/* z-index below the side menu and its backdrop (45, 50) */}
      <header
        className={`sticky top-0 z-[42] font-serif backdrop-blur-xl transition-all duration-300 ${
          scrolled ? "bg-cream/[0.98] shadow-[0_1px_0_0_var(--color-line),0_4px_24px_-4px_rgba(0,0,0,0.06)]" : "bg-cream/[0.92] shadow-[0_1px_0_0_var(--color-line)]"
        }`}
      >
        {/* Accent line */}
        <div className="h-[3px] bg-[linear-gradient(90deg,#f97316,#ea580c_40%,#c2410c)]" />

        <div className="flex h-16 items-center justify-between px-3 lg:px-8">

          {/* ── LEFT ── */}
          {onMenuClick && (
            <button
              type="button"
              onClick={onMenuClick}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="app-sidebar"
              className="btn btn-ghost btn-icon -ml-1 mr-1 shrink-0 md:hidden"
            >
              <Menu size={22} aria-hidden="true" />
            </button>
          )}
          <p className="m-0 flex-1 min-w-0 pr-3 text-[12px] sm:text-[14px] lg:text-base font-semibold leading-snug text-dark">
            {COLLEGE_NAME}
          </p>

          {/* ── RIGHT ── */}
          <div className="flex shrink-0 items-center gap-1.5">

            {/* Students: scan the library door QR code from any page */}
            {user?.role === "user" && (
              <button
                type="button"
                onClick={openScanner}
                aria-label="Scan library QR code"
                title="Scan library QR code"
                className={`${iconButton} bg-transparent text-ink-mid hover:bg-cream-deep`}
              >
                <ScanLine size={24} aria-hidden="true" />
              </button>
            )}

            {/* Notifications */}
            <div className="static sm:relative" ref={notifRef} onBlur={closeOnBlur} onKeyDown={(event) => notifOpen && onEscape(event, notifButton)}>
              <button
                ref={notifButton}
                type="button"
                onClick={() => setOpen(notifOpen ? null : "notifications")}
                aria-label={unreadCount > 0 ? `Notifications, ${unreadCount > 9 ? "9+" : unreadCount} unread` : "Notifications"}
                aria-expanded={notifOpen}
                aria-haspopup="dialog"
                aria-controls={notifOpen ? panelId : undefined}
                className={`${iconButton} ${notifOpen ? "bg-brand-tint text-brand-strong" : "bg-transparent text-ink-mid hover:bg-cream-deep"}`}
              >
                <Bell size={24} aria-hidden="true" />
                {unreadCount > 0 && (
                  <span aria-hidden="true" className="absolute right-0 top-px flex h-[19px] min-w-[19px] items-center justify-center rounded-lg border-2 border-cream bg-brand-strong px-1 font-sans text-[12px] font-semibold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  ref={panelRef}
                  id={panelId}
                  role="dialog"
                  aria-label="Notifications"
                  tabIndex={-1}
                  className={`${dropdown} right-3 w-[calc(100%-24px)] max-w-[340px] outline-none sm:right-0 sm:w-[340px]`}
                >
                  <div className="flex items-center justify-between border-b border-line bg-cream-deep px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <h2 className="m-0 font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">Notifications</h2>
                      {unreadCount > 0 && (
                        <span className="rounded-lg bg-brand-strong px-2 py-0.5 font-sans text-[12px] font-semibold text-white">{unreadCount}</span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => fromPanel(markAllNotificationsRead())}
                        className="hit-44 cursor-pointer border-0 bg-transparent font-sans text-[12px] font-semibold text-brand-deep hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-[320px] overflow-y-auto" tabIndex={notifications.length ? 0 : undefined} role="region" aria-label="Notification list">
                    {loading ? (
                      <div className="flex justify-center p-10" role="status">
                        <span aria-hidden="true" className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-brand" />
                        <span className="sr-only">Loading notifications</span>
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="p-10 text-center font-sans">
                        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-cream-deep text-tan" aria-hidden="true">
                          <Bell size={20} />
                        </div>
                        <p className="m-0 text-[12px] text-ink-soft">All caught up</p>
                        <p className="m-0 mt-1 text-[12px] text-ink-soft">No new notifications</p>
                      </div>
                    ) : (
                      <ul className="m-0 list-none p-0 font-sans">
                        {notifications.map((notif) => {
                          const style = TYPE_STYLES[notif.type] || OTHER_TYPE;
                          return (
                            <li
                              key={notif._id}
                              className={`flex items-start gap-3 border-b border-line-soft px-4 py-3 transition-colors ${notif.read ? "hover:bg-cream-deep" : "bg-brand-tint"}`}
                            >
                              <span aria-hidden="true" className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${style.tint}`}>
                                <span className={`block h-2 w-2 rounded-full ${style.dot}`} />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="m-0 text-[13px] leading-normal text-ink">
                                  {!notif.read && <span className="sr-only">Unread: </span>}
                                  {notif.message}
                                </p>
                                <p className="m-0 mt-1 text-[12px] text-ink-soft">
                                  {new Date(notif.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                                </p>
                              </div>
                              {!notif.read && <span aria-hidden="true" className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />}
                              <button
                                type="button"
                                onClick={() => fromPanel(deleteNotification(notif._id))}
                                aria-label={`Delete notification: ${notif.message}`}
                                className="hit-44 flex shrink-0 cursor-pointer rounded-md border-0 bg-transparent p-0.5 text-ink-soft hover:text-danger"
                              >
                                <Trash2 size={12} aria-hidden="true" />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  <div className="border-t border-line bg-cream-deep px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => fromPanel(fetchNotifications())}
                      className="w-full cursor-pointer border-0 bg-transparent font-sans text-[12px] text-ink-soft hover:text-ink max-md:min-h-11"
                    >
                      Refresh
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Profile */}
            <div className="relative" ref={profileRef} onKeyDown={(event) => profileOpen && onEscape(event, profileButton)}>
              <button
                ref={profileButton}
                type="button"
                onClick={toggleProfile}
                onKeyDown={onProfileButtonKey}
                aria-label={user?.avatar?.url ? "Account menu" : `${initials}, account menu`}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                aria-controls={profileOpen ? menuId : undefined}
                className={`flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border-0 p-1 transition-colors ${profileOpen ? "bg-cream-deep" : "bg-transparent hover:bg-cream-deep"}`}
              >
                <span className="block h-[34px] w-[34px] shrink-0 overflow-hidden rounded-lg border-2 border-line shadow-md">
                  {avatar("text-[12px]")}
                </span>
              </button>

              {profileOpen && (
                <div className={`${dropdown} right-0 w-60`}>
                  {/* Profile header */}
                  <div className="relative overflow-hidden bg-dark px-4 py-5">
                    <div aria-hidden="true" className="absolute -right-5 -top-5 h-20 w-20 rounded-full bg-brand/10" />
                    <div className="relative flex items-center gap-3">
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border-2 border-white/15">{avatar("text-sm")}</div>
                      <div className="min-w-0">
                        <p className="m-0 truncate font-serif text-sm font-semibold text-white">{user?.name}</p>
                        <p className="m-0 mt-[3px] font-sans text-[12px] leading-snug text-line [overflow-wrap:anywhere]">{user?.email}</p>
                      </div>
                    </div>
                  </div>

                  <div ref={menuRef} id={menuId} role="menu" aria-label="Account" onKeyDown={onMenuKey}>
                    <div role="none" className="p-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        tabIndex={-1}
                        onClick={() => {
                          close(profileButton); // the popup hands focus back here when it closes
                          setProfilePopupOpen(true);
                        }}
                        className={`${menuItem} hover:bg-cream-deep focus-visible:bg-cream-deep`}
                      >
                        <span aria-hidden="true" className="flex h-[26px] w-[26px] items-center justify-center rounded-lg bg-line-soft text-ink-soft">
                          <User size={12} />
                        </span>
                        <span className="text-[13px] font-medium text-ink-mid">View profile</span>
                      </button>
                      {/* The installed app is the scanner, so only students get it */}
                      {user?.role === "user" && <InstallMenuItem onInstall={() => close(profileButton)} />}
                    </div>

                    <div role="none" className="border-t border-line p-1.5">
                      <button type="button" role="menuitem" tabIndex={-1} onClick={handleLogout} className={`${menuItem} hover:bg-danger-tint focus-visible:bg-danger-tint`}>
                        <span aria-hidden="true" className="flex h-[26px] w-[26px] items-center justify-center rounded-lg bg-danger-tint text-danger">
                          <LogOut size={12} />
                        </span>
                        <span className="text-[13px] font-medium text-danger">Sign out</span>
                      </button>
                    </div>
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
