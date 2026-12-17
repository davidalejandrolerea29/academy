import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import LandingPage from './LandingPage';

/**
 * Raíz del sitio: visitantes ven la landing; usuarios con sesión van directo al portal.
 */
const RootRoute: React.FC = () => {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-orange-500" />
      </div>
    );
  }

  if (currentUser) return <Navigate to="/rooms" replace />;
  return <LandingPage />;
};

export default RootRoute;
