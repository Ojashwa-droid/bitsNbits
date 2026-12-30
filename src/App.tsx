import { useLayoutEffect, useRef } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DashboardPage } from './pages/DashboardPage';
import { DemoQuizProvider } from './hooks/useQuizMode';
import { DemoAccessProvider, useDemoAccess } from './hooks/useDemoAccess';
import { useAuth } from './hooks/useAuth';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ProgressPage } from './pages/ProgressPage';
import { QuizResultsPage } from './pages/QuizResultsPage';
import { QuizSessionPage } from './pages/QuizSessionPage';
import { QuizSetupPage } from './pages/QuizSetupPage';
import { UploadPage } from './pages/UploadPage';

function DemoRoute() {
  const { active } = useDemoAccess();
  return active ? <DemoQuizProvider><Outlet /></DemoQuizProvider> : <Navigate to="/login" replace />;
}

function AppRoutes() {
  const { pathname, hash } = useLocation();
  const { status } = useAuth();
  const { endDemo } = useDemoAccess();
  const previousPath = useRef(pathname);
  const previousHash = useRef(hash);

  useLayoutEffect(() => {
    if (previousPath.current === pathname && previousHash.current === hash) return;
    if (previousPath.current.startsWith('/demo') && !pathname.startsWith('/demo')) endDemo();
    previousPath.current = pathname;
    previousHash.current = hash;
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView({ behavior: 'instant' });
    else window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, hash, endDemo]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={status === 'authenticated' ? <HomePage /> : <Navigate to="/login" replace />} />
      <Route path="/home" element={<HomePage />} />
      <Route path="/demo" element={<DemoRoute />}>
        <Route index element={<QuizSetupPage />} />
        <Route path="session" element={<QuizSessionPage />} />
        <Route path="results" element={<QuizResultsPage />} />
      </Route>
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/upload"
        element={
          <ProtectedRoute>
            <UploadPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/quiz"
        element={
          <ProtectedRoute>
            <QuizSetupPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/quiz/session"
        element={
          <ProtectedRoute>
            <QuizSessionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/quiz/results"
        element={
          <ProtectedRoute>
            <QuizResultsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/progress"
        element={
          <ProtectedRoute>
            <ProgressPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export function App() {
  return <DemoAccessProvider><AppRoutes /></DemoAccessProvider>;
}

export default App;
