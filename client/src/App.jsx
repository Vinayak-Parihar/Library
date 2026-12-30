import React, { lazy, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useDispatch, useSelector } from 'react-redux';
import { getUser } from './store/slices/authSlice';
import { fetchBooks } from './store/slices/bookSlice';

import LandingPage from './pages/LandingPage';
import LoadBoundary from './components/LoadBoundary';
import { safeNext } from './utils/safeNext';

// The landing page is what a visitor sees first, so it ships with the app.
// Every other page is downloaded when it is first opened.
const Home = lazy(() => import('./pages/Home'));
const Login = lazy(() => import('./pages/Login'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const SetPassword = lazy(() => import('./pages/SetPassword'));
const Scan = lazy(() => import('./pages/Scan'));

// FIX: All guards read `initializing` and return null (blank) while getUser()
// is still in flight. Without this, a logged-in user hitting refresh briefly
// sees the login page before being redirected — causing a visible flash.

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, initializing } = useSelector((state) => state.auth);
  const location = useLocation();
  if (initializing) return null;
  if (!isAuthenticated) {
    // Come back here after logging in (e.g. a door QR scan made while logged out)
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return children;
};

const AdminRoute = ({ children }) => {
  const { isAuthenticated, initializing, user } = useSelector((state) => state.auth);
  if (initializing) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.role !== "admin") return <Navigate to="/dashboard" replace />;
  return children;
};

const GuestRoute = ({ children }) => {
  const { isAuthenticated, initializing, user } = useSelector((state) => state.auth);
  const location = useLocation();
  if (initializing) return null;
  if (isAuthenticated) {
    const next = safeNext(location.search);
    return <Navigate to={next || (user?.role === "admin" ? "/admin/dashboard" : "/dashboard")} replace />;
  }
  return children;
};

const AppRoutes = () => {
  const dispatch = useDispatch();
  const { isAuthenticated } = useSelector((state) => state.auth);

  useEffect(() => {
    dispatch(getUser());
  }, [dispatch]);

  useEffect(() => {
    if (isAuthenticated) {
      dispatch(fetchBooks());
    }
  }, [dispatch, isAuthenticated]);

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/dashboard" element={<ProtectedRoute><Home /></ProtectedRoute>} />
      <Route path="/admin/dashboard" element={<AdminRoute><Home /></AdminRoute>} />
      <Route path="/scan" element={<ProtectedRoute><Scan /></ProtectedRoute>} />
      <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
      <Route path="/password/forgot" element={<ForgotPassword />} />
      <Route path="/password/reset/:token" element={<ResetPassword />} />
      <Route path="/password/setup/:token" element={<SetPassword />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

const App = () => {
  return (
    <Router>
      <LoadBoundary className="min-h-screen items-center">
        <AppRoutes />
      </LoadBoundary>
      <Toaster
        position="bottom-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#000000',
            color: '#fff',
            padding: '16px 24px',
            fontSize: '12px',
            fontWeight: '700',
            textTransform: 'uppercase',
            letterSpacing: "0.1em",
            borderRadius: '0px',
            borderLeft: '4px solid #f97316',
          },
        }}
      />
    </Router>
  );
};

export default App;