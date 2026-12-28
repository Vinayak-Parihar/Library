import React, { useEffect, useSyncExternalStore } from "react";
import { useDispatch, useSelector } from "react-redux";
import { resetAuthSlice } from "../store/slices/authSlice";
import { toast } from "react-hot-toast";
import { RiAdminFill } from "react-icons/ri";
import {
  LayoutDashboard, Book, Library, Users,
  X, BookOpenCheck, Layers, ChevronLeft, ChevronRight, Tags, DoorOpen, ScanLine, ClipboardCheck
} from "lucide-react";
import { toggleAddNewAdminPopup } from "../store/slices/popUpSlice";
import AddNewAdmin from "../popups/AddNewAdmin";
import { Sparkles } from "lucide-react";
import { CollegeLogo } from "../components/Brand";
import SidebarClock from "../components/SidebarClock";
import { COLLEGE_SHORT_NAME } from "../constants/college";

// Collapsing applies from this width up. On phones the sidebar is a full-width drawer
const desktopQuery = window.matchMedia("(min-width: 768px)");
const watchDesktop = (onChange) => {
  desktopQuery.addEventListener("change", onChange);
  return () => desktopQuery.removeEventListener("change", onChange);
};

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

  const handleNavClick = (component) => {
    setSelectedComponent(component);
    if (window.innerWidth < 768) setIsSideBarOpen(false);
  };

  useEffect(() => {
    if (error) { toast.error(error); dispatch(resetAuthSlice()); }
    if (message) { toast.success(message); dispatch(resetAuthSlice()); }
  }, [dispatch, error, message]);

  // ── Color tokens matching landing/login page ──
  const C = {
    bg: "#faf6f0",              // warm cream background
    bgDeep: "#f5ede0",          // slightly deeper cream
    border: "#e8ddd0",          // warm border
    orange: "#f97316",          // primary accent
    orangeDeep: "#ea580c",
    textPrimary: "#2d1f0e",     // dark warm brown
    textMuted: "#a89070",       // muted brown
    textFaint: "#c4a882",       // very faint
    sectionLabel: "#c4a882",
    dark: "#1a1612",            // near-black warm
  };

  const NavItem = ({ name, icon: Icon, label }) => {
    const isActive = selectedComponent === name;
    return (
      <button
        onClick={() => handleNavClick(name)}
        title={collapsed ? label : undefined}
        aria-label={label}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: collapsed ? "center" : "flex-start",
          gap: collapsed ? 0 : 10,
          padding: collapsed ? "8px 0" : "8px 12px",
          borderRadius: 10,
          border: isActive ? `1.5px solid rgba(249,115,22,0.2)` : "1.5px solid transparent",
          cursor: "pointer",
          transition: "all 0.2s ease",
          background: isActive ? "#fff7ed" : "transparent",
          position: "relative",
          marginBottom: 2,
        }}
        onMouseEnter={e => {
          if (!isActive) {
            e.currentTarget.style.background = C.bgDeep;
            e.currentTarget.style.borderColor = C.border;
          }
        }}
        onMouseLeave={e => {
          if (!isActive) {
            e.currentTarget.style.background = "transparent";
            e.currentTarget.style.borderColor = "transparent";
          }
        }}
      >
        {/* Active indicator */}
        {isActive && (
          <span style={{
            position: "absolute",
            left: -1,
            top: "50%",
            transform: "translateY(-50%)",
            width: 3,
            height: 18,
            borderRadius: "0 3px 3px 0",
            background: C.orange,
          }} />
        )}

        {/* Icon */}
        <span style={{
          width: 28,
          height: 28,
          borderRadius: 8,
          background: isActive ? "#fff7ed" : C.bgDeep,
          border: `1px solid ${isActive ? "rgba(249,115,22,0.2)" : C.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          transition: "all 0.2s",
        }}>
          <Icon size={13} color={isActive ? C.orange : C.textMuted} />
        </span>

        {!collapsed && <span style={{
          fontSize: 12,
          fontWeight: 600,
          letterSpacing: "0.03em",
          color: isActive ? C.textPrimary : C.textMuted,
          flex: 1,
          textAlign: "left",
          fontFamily: "system-ui, sans-serif",
          transition: "color 0.2s",
        }}>
          {label}
        </span>}

        {isActive && !collapsed && <ChevronRight size={11} color={C.orange} />}
      </button>
    );
  };

  const SectionLabel = ({ label }) => (
    collapsed ? <div style={{ height: 1, background: C.border, margin: "10px 6px" }} /> :
    <p style={{
      padding: "14px 12px 5px",
      fontSize: 8,
      fontWeight: 800,
      letterSpacing: "0.28em",
      textTransform: "uppercase",
      color: C.sectionLabel,
      fontFamily: "system-ui, sans-serif",
      margin: 0,
    }}>
      {label}
    </p>
  );

  return (
    <>
      {/* Mobile Overlay */}
      {isSideBarOpen && (
        <div
          onClick={() => setIsSideBarOpen(false)}
          style={{
            position: "fixed", inset: 0,
            background: "rgba(26,22,18,0.5)",
            backdropFilter: "blur(4px)",
            zIndex: 45,
          }}
          className="md:hidden"
        />
      )}

      <aside
        style={{
          position: "fixed",
          top: 0, left: 0,
          zIndex: 50,
          height: "100dvh",
          width: collapsed ? 72 : 232,
          display: "flex",
          flexDirection: "column",
          background: C.bg,
          borderRight: `1.5px solid ${C.border}`,
          boxShadow: "4px 0 32px rgba(0,0,0,0.06)",
          fontFamily: "'Georgia', serif",
        }}
        className={`transition-[translate,width] duration-300 ease-in-out ${isSideBarOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0`}
      >

        {/* Orange accent bar top */}
        <div style={{ height: 3, background: `linear-gradient(90deg, ${C.orange}, ${C.orangeDeep})`, flexShrink: 0 }} />

        {/* ── Logo, brand name and collapse / close buttons ── */}
        <div
          className={`flex items-center ${collapsed ? "flex-col gap-2" : "gap-2.5"}`}
          style={{ padding: collapsed ? "12px 0 10px" : "12px 14px", borderBottom: `1px solid ${C.border}`, flexShrink: 0 }}
        >
          <CollegeLogo size={36} />

          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p style={{ color: C.textPrimary, fontSize: 15, fontWeight: 800, letterSpacing: "0.08em", margin: 0, lineHeight: 1.1 }}>
                {COLLEGE_SHORT_NAME}
              </p>
              <p style={{ color: C.textMuted, fontSize: 8, fontWeight: 700, letterSpacing: "0.25em", textTransform: "uppercase", margin: "3px 0 0", fontFamily: "system-ui" }}>
                Library
              </p>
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
            className="hidden md:flex items-center justify-center"
            style={{ width: 26, height: 26, flexShrink: 0, background: C.bgDeep, border: `1px solid ${C.border}`, borderRadius: 8, cursor: "pointer" }}
          >
            {collapsed ? <ChevronRight size={14} color={C.textMuted} /> : <ChevronLeft size={14} color={C.textMuted} />}
          </button>

          {/* Phones: close the drawer */}
          <button
            type="button"
            onClick={() => setIsSideBarOpen(false)}
            aria-label="Close menu"
            className="flex items-center justify-center md:hidden"
            style={{ width: 26, height: 26, flexShrink: 0, background: C.bgDeep, border: `1px solid ${C.border}`, borderRadius: 8, cursor: "pointer" }}
          >
            <X size={13} color={C.textMuted} />
          </button>
        </div>

        {/* ── Navigation ── */}
        <nav style={{ flex: 1, padding: collapsed ? "4px 10px" : "4px 12px", overflowY: "auto" }}>

          <SectionLabel label="Core" />
          <NavItem name="dashboard" icon={LayoutDashboard} label="Dashboard" />
          {user?.role === "user" && <NavItem name="library" icon={ScanLine} label="Library Check-in" />}
          {user?.role === "admin" && <NavItem name="visits" icon={DoorOpen} label="Library Visits" />}
          <NavItem name="books" icon={Book} label="Catalog" />
          <NavItem name="ai" icon={Sparkles} label="AI Picks" />

          {user?.role === "admin" && (
            <>
              <SectionLabel label="Control" />
              <NavItem name="catalog" icon={Library} label="Inventory" />
              <NavItem name="categories" icon={Tags} label="Categories" />
              <NavItem name="users" icon={Users} label="User Base" />
              <NavItem name="requests" icon={ClipboardCheck} label="Change Requests" />

              <div style={{ marginTop: 8 }}>
                <button
                  onClick={() => dispatch(toggleAddNewAdminPopup())}
                  title={collapsed ? "New Admin" : undefined}
                  aria-label="New Admin"
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: collapsed ? "center" : "flex-start",
                    gap: collapsed ? 0 : 10,
                    padding: collapsed ? "8px 0" : "8px 12px",
                    borderRadius: 10,
                    border: `1.5px dashed rgba(249,115,22,0.35)`,
                    background: "rgba(249,115,22,0.04)",
                    cursor: "pointer",
                    transition: "all 0.2s",
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = "rgba(249,115,22,0.08)";
                    e.currentTarget.style.borderColor = "rgba(249,115,22,0.5)";
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = "rgba(249,115,22,0.04)";
                    e.currentTarget.style.borderColor = "rgba(249,115,22,0.35)";
                  }}
                >
                  <span style={{
                    width: 28, height: 28,
                    borderRadius: 8,
                    background: "#fff7ed",
                    border: "1px solid rgba(249,115,22,0.2)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>
                    <RiAdminFill size={13} color={C.orange} />
                  </span>
                  {!collapsed && <span style={{ fontSize: 11, fontWeight: 700, color: C.orange, letterSpacing: "0.04em", fontFamily: "system-ui" }}>
                    New Admin
                  </span>}
                </button>
              </div>
            </>
          )}

          {user?.role === "user" && (
            <>
              <SectionLabel label="Personal" />
              <NavItem name="my borrowed books" icon={BookOpenCheck} label="My Records" />
            </>
          )}

        </nav>

        {/* ── Date and time ── */}
        <div style={{ padding: collapsed ? "12px 4px" : "14px 16px 16px", borderTop: `1px solid ${C.border}`, flexShrink: 0 }}>
          <SidebarClock compact={collapsed} />
        </div>

      </aside>

      {addNewAdminPopup && <AddNewAdmin />}
    </>
  );
};

export default SideBar;