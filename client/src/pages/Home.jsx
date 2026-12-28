import React, { useEffect, useState } from 'react';
import { GiHamburgerMenu } from "react-icons/gi";
import { useSelector } from "react-redux";
import Sidebar from "../layout/SideBar";
import UserDashboard from '../components/UserDashboard';
import AdminDashboard from '../components/AdminDashBoard';
import ComingSoon from '../components/ComingSoon';
import Suggestions from '../components/Suggestions';
import SuggestionInbox from '../components/SuggestionInbox';
import BookManagement from '../components/BookManagement';
import Catalog from '../components/Catalog';
import Users from '../components/Users';
import MyBorrowedBooks from '../components/MyBorrowedBooks';
import Header from '../layout/Header';
import AIRecommendations from '../components/AIRecommendations';
import CategoryManagement from '../components/CategoryManagement';
import LibraryVisits from '../components/LibraryVisits';
import LibraryCheckIn from '../components/LibraryCheckIn';
import ProfileRequests from '../components/ProfileRequests';

// Pages students cannot use yet; delete an entry to open that page to them
const COMING_SOON = {
  books: { tag: "Browse", title: "Library Catalog" },
  ai: { tag: "AI Powered", title: "Book Recommendations" },
  "my borrowed books": { tag: "Personal", title: "My Borrowed Books" },
};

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
    <div className="flex h-screen bg-[#faf6f0] overflow-hidden">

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
      <div className={`flex-1 flex flex-col h-screen overflow-y-auto transition-[margin] duration-300 ${isCollapsed ? "md:ml-[72px]" : "md:ml-[232px]"}`}>

        <Header />

        {/* MOBILE HAMBURGER */}
        <div className="md:hidden sticky top-0 z-40 flex justify-end p-3 bg-[#faf6f0] border-b border-[#e8ddd0]">
          <div
            className="bg-[#1a1612] rounded-xl h-9 w-9 flex justify-center items-center text-white shadow-lg cursor-pointer active:scale-90 transition-transform"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          >
            <GiHamburgerMenu className="text-base" />
          </div>
        </div>

        {/* CONTENT — no extra padding; each component owns its own */}
        <div className="flex-1 min-h-0">
          {(() => {
            if (user?.role === "user" && COMING_SOON[selectedComponent]) {
              return <ComingSoon key={selectedComponent} {...COMING_SOON[selectedComponent]} />;
            }
            switch (selectedComponent) {
              case "dashboard":
                return user?.role === "user" ? <UserDashboard /> : <AdminDashboard onOpenRequests={openRequests} onOpenVisits={() => selectFromSidebar("visits")} />;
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
                return user?.role === "user" ? <UserDashboard /> : <AdminDashboard onOpenRequests={openRequests} onOpenVisits={() => selectFromSidebar("visits")} />;
            }
          })()}
        </div>

      </div>
    </div>
  );
};

export default Home;