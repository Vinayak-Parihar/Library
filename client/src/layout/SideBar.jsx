import React, { useEffect, useRef, useSyncExternalStore } from "react";
import { useDispatch, useSelector } from "react-redux";
import { resetAuthSlice } from "../store/slices/authSlice";
import { toast } from "react-hot-toast";
import { RiAdminFill } from "react-icons/ri";
import {
  LayoutDashboard, Book, Library, Users, Sparkles,
  X, BookOpenCheck, ChevronLeft, ChevronRight, Tags, DoorOpen, ScanLine, ClipboardCheck, Lightbulb
} from "lucide-react";
import { toggleAddNewAdminPopup } from "../store/slices/popUpSlice";
import AddNewAdmin from "../popups/AddNewAdmin";
import { CollegeLogo } from "../components/Brand";
import { COLLEGE_SHORT_NAME } from "../constants/college";

// Collapsing applies from this width up. On phones the sidebar is a full-width drawer
const desktopQuery = window.matchMedia("(min-width: 768px)");
const watchDesktop = (onChange) => {
  desktopQuery.addEventListener("change", onChange);
  return () => desktopQuery.removeEventListener("change", onChange);
};

const smallButton = "hit-44 flex h-[26px] w-[26px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line bg-cream-deep text-ink-soft";

// Defined outside SideBar: a component made during render is rebuilt each time, which drops keyboard focus
const NavItem = ({ icon, label, active, collapsed, onClick }) => {
  const Icon = icon;
  return (
    <button
      type="button"
      onClick={onClick}
      title={collapsed ? label : undefined}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={`relative mb-0.5 flex w-full cursor-pointer items-center rounded-lg border-[1.5px] transition-colors max-md:min-h-11 ${
        collapsed ? "justify-center py-2" : "justify-start gap-2.5 px-3 py-2"
      } ${active ? "border-brand/20 bg-brand-tint" : "border-transparent bg-transparent hover:border-line hover:bg-cream-deep"}`}
    >
      {/* Active indicator */}
      {active && <span aria-hidden="true" className="absolute -left-px top-1/2 h-[18px] w-[3px] -translate-y-1/2 rounded-r-[3px] bg-brand" />}

      <span
        aria-hidden="true"
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
          active ? "border-brand/20 bg-brand-tint text-brand" : "border-line bg-cream-deep text-ink-soft"
        }`}
      >
        <Icon size={13} />
      </span>

      {!collapsed && (
        <span className={`flex-1 text-left font-sans text-sm ${active ? "font-semibold text-ink" : "font-medium text-ink-soft"}`}>{label}</span>
      )}

      {active && !collapsed && <ChevronRight size={11} className="text-brand" aria-hidden="true" />}
    </button>
  );
};

const SectionLabel = ({ label, collapsed }) =>
  collapsed ? (
    <div className="mx-1.5 my-2.5 h-px bg-line" />
  ) : (
    <p className="m-0 px-3 pb-[5px] pt-3.5 font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">{label}</p>
  );

const SideBar = ({
  isSideBarOpen,
  setIsSideBarOpen,
  isCollapsed,
  onToggleCollapse,
  setSelectedComponent,
  selectedComponent,
}) => {
  const dispatch = useDispatch();
  const isDesktop = useSyncExternalStore(watchDesktop, () => desktopQuery.matches);
  const collapsed = isCollapsed && isDesktop;
  const { addNewAdminPopup } = useSelector((state) => state.popup);
  const { user, error, message } = useSelector((state) => state.auth);
  const closeButton = useRef(null);
  const drawerOpen = isSideBarOpen && !isDesktop;

  const handleNavClick = (component) => {
    setSelectedComponent(component);
    if (!isDesktop) setIsSideBarOpen(false);
  };

  // The open drawer on a phone behaves like a dialog: focus moves in, the page behind
  // cannot be reached, Escape closes it, and focus returns to the menu button
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const opener = document.activeElement;
    const page = document.getElementById("app-content");
    if (page) page.inert = true;
    closeButton.current?.focus();
    const onKey = (event) => event.key === "Escape" && setIsSideBarOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (page) page.inert = false;
      opener?.focus?.();
    };
  }, [drawerOpen, setIsSideBarOpen]);

  useEffect(() => {
    if (error) { toast.error(error); dispatch(resetAuthSlice()); }
    if (message) { toast.success(message); dispatch(resetAuthSlice()); }
  }, [dispatch, error, message]);

  const item = (name, icon, label) => (
    <NavItem icon={icon} label={label} active={selectedComponent === name} collapsed={collapsed} onClick={() => handleNavClick(name)} />
  );

  return (
    <>
      {/* Mobile Overlay */}
      {isSideBarOpen && (
        <div
          aria-hidden="true"
          onClick={() => setIsSideBarOpen(false)}
          className="fixed inset-0 z-[45] bg-dark/50 backdrop-blur-sm md:hidden"
        />
      )}

      <aside
        id="app-sidebar"
        aria-label="Sidebar"
        // Closed on a phone, the drawer is off-screen: keep it out of the Tab order and the screen reader
        inert={!isDesktop && !isSideBarOpen}
        className={`fixed left-0 top-0 z-50 flex h-dvh flex-col border-r-[1.5px] border-line bg-cream font-serif shadow-[4px_0_32px_rgba(0,0,0,0.06)] transition-[translate,width] duration-300 ease-in-out ${
          collapsed ? "w-[72px]" : "w-[232px]"
        } ${isSideBarOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0`}
      >

        {/* Orange accent bar top */}
        <div className="h-[3px] shrink-0 bg-[linear-gradient(90deg,#f97316,#ea580c)]" />

        {/* ── Logo, brand name and collapse / close buttons ── */}
        <div className={`flex shrink-0 items-center border-b border-line ${collapsed ? "flex-col gap-2 pb-2.5 pt-3" : "gap-2.5 px-3.5 py-3"}`}>
          <CollegeLogo size={36} />

          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="m-0 text-[15px] font-bold leading-[1.1] tracking-[0.06em] text-ink">{COLLEGE_SHORT_NAME}</p>
              <p className="m-0 mt-[3px] font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">Library</p>
            </div>
          )}

          {/* Larger screens: collapse or expand */}
          <button
            id="sidebarToggleBtn"
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            className={`${smallButton} max-md:hidden`}
          >
            {collapsed ? <ChevronRight size={14} aria-hidden="true" /> : <ChevronLeft size={14} aria-hidden="true" />}
          </button>

          {/* Phones: close the drawer */}
          <button ref={closeButton} type="button" onClick={() => setIsSideBarOpen(false)} aria-label="Close menu" className={`${smallButton} md:hidden`}>
            <X size={13} aria-hidden="true" />
          </button>
        </div>

        {/* ── Navigation ── */}
        <nav aria-label="Main" className={`flex-1 overflow-y-auto py-1 ${collapsed ? "px-2.5" : "px-3"}`}>

          <SectionLabel label="Core" collapsed={collapsed} />
          {item("dashboard", LayoutDashboard, "Dashboard")}
          {user?.role === "user" && item("library", ScanLine, "Library Check-in")}
          {user?.role === "admin" && item("visits", DoorOpen, "Library Visits")}
          {item("books", Book, "Catalog")}
          {item("ai", Sparkles, "AI Picks")}

          {user?.role === "admin" && (
            <>
              <SectionLabel label="Control" collapsed={collapsed} />
              {item("catalog", Library, "Inventory")}
              {item("categories", Tags, "Categories")}
              {item("users", Users, "User Base")}
              {item("requests", ClipboardCheck, "Change Requests")}
              {item("suggestions", Lightbulb, "Suggestions")}

              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => dispatch(toggleAddNewAdminPopup())}
                  title={collapsed ? "New Admin" : undefined}
                  aria-label="New Admin"
                  className={`flex w-full cursor-pointer items-center rounded-lg border-[1.5px] border-dashed border-brand/35 bg-brand/[0.04] transition-colors hover:border-brand/50 hover:bg-brand/[0.08] max-md:min-h-11 ${
                    collapsed ? "justify-center py-2" : "justify-start gap-2.5 px-3 py-2"
                  }`}
                >
                  <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-lg border border-brand/20 bg-brand-tint text-brand">
                    <RiAdminFill size={13} />
                  </span>
                  {!collapsed && <span className="font-sans text-sm font-semibold text-brand-strong">New Admin</span>}
                </button>
              </div>
            </>
          )}

          {user?.role === "user" && (
            <>
              <SectionLabel label="Personal" collapsed={collapsed} />
              {item("my borrowed books", BookOpenCheck, "My Records")}
              {item("suggestions", Lightbulb, "Suggestions")}
            </>
          )}

        </nav>

      </aside>

      {addNewAdminPopup && <AddNewAdmin />}
    </>
  );
};

export default SideBar;
