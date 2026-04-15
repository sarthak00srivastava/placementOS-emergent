import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import AuthCallback from "@/pages/AuthCallback";
import LandingPage from "@/pages/LandingPage";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import DashboardPage from "@/pages/DashboardPage";
import ResumePage from "@/pages/ResumePage";
import ApplicationsPage from "@/pages/ApplicationsPage";
import CompanyPrepPage from "@/pages/CompanyPrepPage";
import SkillGapPage from "@/pages/SkillGapPage";
import ResumeOptimizerPage from "@/pages/ResumeOptimizerPage";
import JDMatchPage from "@/pages/JDMatchPage";
import RecruiterSimPage from "@/pages/RecruiterSimPage";
import ProfilePage from "@/pages/ProfilePage";
import { Toaster } from "@/components/ui/sonner";
import "@/App.css";

function AppRouter() {
  const location = useLocation();
  if (location.hash?.includes("session_id=")) {
    return <AuthCallback />;
  }
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route path="/resume" element={<ProtectedRoute><ResumePage /></ProtectedRoute>} />
      <Route path="/resume/optimizer/:resumeId" element={<ProtectedRoute><ResumeOptimizerPage /></ProtectedRoute>} />
      <Route path="/applications" element={<ProtectedRoute><ApplicationsPage /></ProtectedRoute>} />
      <Route path="/companies" element={<ProtectedRoute><CompanyPrepPage /></ProtectedRoute>} />
      <Route path="/skills" element={<ProtectedRoute><SkillGapPage /></ProtectedRoute>} />
      <Route path="/jd-match" element={<ProtectedRoute><JDMatchPage /></ProtectedRoute>} />
      <Route path="/recruiter-sim" element={<ProtectedRoute><RecruiterSimPage /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRouter />
        <Toaster position="top-right" richColors />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
