import React, { lazy, useEffect, useState } from 'react';
import { useSelector } from "react-redux";
import Sidebar from "../layout/SideBar";
import Header from '../layout/Header';
import LoadBoundary from '../components/LoadBoundary';

// Each page's code is downloaded when it is first opened
const UserDashboard = lazy(() => import('../components/UserDashboard'));
const AdminDashboard = lazy(() => import('../components/AdminDashBoard'));
const Suggestions = lazy(() => import('../components/Suggestions'));
const SuggestionInbox = lazy(() => import('../components/SuggestionInbox'));
const BookManagement = lazy(() => import('../components/BookManagement'));
const Catalog = lazy(() => import('../components/Catalog'));
const Users = lazy(() => import('../components/Users'));
const MyBorrowedBooks = lazy(() => import('../components/MyBorrowedBooks'));
const AIRecommendations = lazy(() => import('../components/AIRecommendations'));
const CategoryManagement = lazy(() => import('../components/CategoryManagement'));
const LibraryVisits = lazy(() => import('../components/LibraryVisits'));
const LibraryCheckIn = lazy(() => import('../components/LibraryCheckIn'));
const ProfileRequests = lazy(() => import('../components/ProfileRequests'));

const Home = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [selectedComponent, setSelectedComponent] = useState("dashboard");
  // Narrow, icon-only sidebar on larger screens; remembered between visits
  const [isCollapsed, setIsCollapsed] = useState(() => localStorage.getItem("sidebarCollapsed") === "true");

  useEffect(() => {
    localStorage.setItem("sidebarCollapsed", String(isCollapsed));
  }, [isCollapsed]);
  const { user } = useSelector((state) => state.auth);
  // Which list "Change Requests" opens on: the dashboard boxes can pick one
  const [requestStatus, setRequestStatus] = useState("pending");
  const openRequests = (status) => {
    setRequestStatus(status);
    setSelectedComponent("requests");
  };
  const selectFromSidebar = (name) => {
    setRequestStatus("pending");
    setSelectedComponent(name);
  };

  return (
    <div className="flex h-screen bg-cream overflow-hidden">
      <a href="#main-content" className="skip-link">Skip to main content</a>

      {/* SIDEBAR */}
      <Sidebar
        isSideBarOpen={isSidebarOpen}
        setIsSideBarOpen={setIsSidebarOpen}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((value) => !value)}
        setSelectedComponent={selectFromSidebar}
        selectedComponent={selectedComponent}
      />

      {/* MAIN - only this scrolls */}
      <div id="app-content" className={`flex-1 flex flex-col h-screen overflow-y-auto transition-[margin] duration-300 ${isCollapsed ? "md:ml-[72px]" : "md:ml-[232px]"}`}>

        <Header onMenuClick={() => setIsSidebarOpen((open) => !open)} menuOpen={isSidebarOpen} />

        {/* CONTENT — no extra padding; each component owns its own */}
        <main id="main-content" tabIndex={-1} className="flex-1 min-h-0 outline-none">
          <LoadBoundary key={selectedComponent}>
          {(() => {
            switch (selectedComponent) {
              case "dashboard":
                return user?.role === "user" ? <UserDashboard /> : <AdminDashboard onOpenRequests={openRequests} onOpenVisits={() => selectFromSidebar("visits")} onNavigate={selectFromSidebar} />;
              case "suggestions":
                return user?.role === "admin" ? <SuggestionInbox /> : <Suggestions />;
              case "books":
                return <BookManagement />;
              case "catalog":
                return <Catalog />;
              case "users":
                return user?.role === "admin" ? <Users /> : null;
              case "requests":
                return user?.role === "admin" ? <ProfileRequests initialStatus={requestStatus} /> : null;
              case "categories":
                return user?.role === "admin" ? <CategoryManagement /> : null;
              case "visits":
                return user?.role === "admin" ? <LibraryVisits /> : null;
              case "library":
                return user?.role === "user" ? <LibraryCheckIn /> : null;
              case "my borrowed books":
                return <MyBorrowedBooks />;
              case "ai":
                return <AIRecommendations />;
              default:
                return user?.role === "user" ? <UserDashboard /> : <AdminDashboard onOpenRequests={openRequests} onOpenVisits={() => selectFromSidebar("visits")} onNavigate={selectFromSidebar} />;
            }
          })()}
          </LoadBoundary>
        </main>

      </div>
    </div>
  );
};

export default Home;