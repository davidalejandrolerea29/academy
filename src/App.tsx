import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';

// Components
import Layout from './components/Layout/Layout';
import LoginPage from './components/Auth/LoginPage';
import RoomManagementPage from './components/RoomManagement/RoomManagementPage';
import MessagingPage from './components/Messaging/MessagingPage';
import UserManagement from './components/Admin/UserManagement';
import RegisterPage from './components/Auth/RegisterPage';
import ChangePasswordPage from './components/Auth/ChangePasswordPage';
import LibraryExplorer from './components/Library/LibraryExplorer';
import BrandLoader from './components/UI/BrandLoader';
import { CallProvider } from './contexts/CallContext';
import { isDevPreview } from './config/devPreview';
import LandingPage from './components/Landing/LandingPage';
import RootRoute from './components/Landing/RootRoute';
import ForgotPasswordPage from './components/Auth/ForgotPasswordPage';
import ResetPasswordPage from './components/Auth/ResetPasswordPage';
import StageCheckout from './components/Checkout/StageCheckout';
import StageEnrollment from './components/StageLearning/StageEnrollment';
import StageLearning from './components/StageLearning/StageLearning';
import StudentPaymentGate from './components/StageLearning/StudentPaymentGate';
import { recurringStageUi, stageRenewalPath } from './services/stageLearning';
import InterviewClassroom from './components/StageLearning/InterviewClassroom';
import { stageAdminDestination, stageStudentDestination } from './services/stageAdmin';
import AcademyAdmin, { academySections } from './components/Admin/Academy/AcademyAdmin';
const isStaging = import.meta.env.VITE_ENGLISH_STAGING === 'true';
// Protected route component
const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  allowedRoles?: string[];
  gatePortal?: boolean;
}> = ({ children, allowedRoles, gatePortal = false }) => {
  const { currentUser, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="auth-page flex items-center justify-center min-h-screen">
        <BrandLoader size="lg" label="Preparando tu academia..." />
      </div>
    );
  }

  if (!currentUser) {
    const adminReturn = isStaging ? stageAdminDestination(location.pathname) : undefined;
    const studentReturn = isStaging ? stageStudentDestination(location.search, location.pathname) : undefined;
    return <Navigate to="/login" replace state={adminReturn ? { adminReturn } : studentReturn ? { stageLearning: true, stageStudentReturn: studentReturn } : undefined} />;
  }

  if (allowedRoles) {
    const userRole = currentUser.role?.description?.toLowerCase();
    if (!userRole || !allowedRoles.map(r => r.toLowerCase()).includes(userRole)) {
      return <Navigate to="/rooms" replace />;
    }
  }



  const studentPortal = /^\/(?:rooms|messages|library|entrevista)(?:\/|$)/.test(location.pathname);
  if (recurringStageUi && gatePortal && studentPortal && currentUser.role?.description === 'Student') {
    if (!currentUser.token) return <Navigate to="/login" replace />;
    return <StudentPaymentGate token={currentUser.token}>{children}</StudentPaymentGate>;
  }
  return <>{children}</>;
};

function StudentPlans() {
  const { search } = useLocation();
  const destination = stageStudentDestination(search);
  return destination && destination !== '/plan-de-prueba'
    ? <Navigate to={destination} replace />
    : <ProtectedRoute allowedRoles={['Student']}><StageLearning /></ProtectedRoute>;
}

// Main App component
function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CallProvider>
          <Routes>
            <Route path="/login" element={isDevPreview ? <Navigate to="/rooms" replace /> : <LoginPage />} />
            {!isStaging && <Route path="/register" element={<RegisterPage />} />}
            <Route path="/cambiar-password" element={<ProtectedRoute><ChangePasswordPage /></ProtectedRoute>} />

            {isStaging && <>
              <Route path="/" element={<RootRoute />} />
              <Route path="/presentacion" element={<LandingPage />} />
              <Route path="/registro-prueba" element={<StageEnrollment />} />
              <Route path="/plan-de-prueba" element={<StudentPlans />} />
              <Route path="/recuperar-password" element={<ForgotPasswordPage />} />
              <Route path="/restablecer-password" element={<ResetPasswordPage />} />
            </>}
            {isStaging && (
              <Route path="/checkout-prueba" element={<ProtectedRoute allowedRoles={['Student']}>{recurringStageUi ? <Navigate to={stageRenewalPath} replace /> : <StageCheckout />}</ProtectedRoute>} />
            )}

            <Route
              path="/"
              element={
                <ProtectedRoute gatePortal>
                  <Layout />
                </ProtectedRoute>
              }
            >
              {!isStaging && <Route index element={<Navigate to="/rooms" replace />} />}

              <Route
                path="rooms"
                element={<RoomManagementPage />}
              />

              {/* <Route
                path="rooms/:roomId"
                element={<VideoRoom />}
              />
               */}
              <Route
                path="messages"
                element={<MessagingPage />}
              />

              <Route
                path="library"
                element={<LibraryExplorer />}
              />

              {isStaging && <Route path="entrevista/:id" element={<ProtectedRoute allowedRoles={['Student']}><InterviewClassroom /></ProtectedRoute>} />}
              {isStaging && academySections.map(section => (
                <Route key={section.path} path={section.path.slice(1)} element={<ProtectedRoute allowedRoles={['Admin']}><AcademyAdmin /></ProtectedRoute>} />
              ))}
              <Route
                path="admin/users"
                element={
                  <ProtectedRoute allowedRoles={['Admin']}>
                    <UserManagement />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/rooms" replace />} />
          </Routes>
        </CallProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App
