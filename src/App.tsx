import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { VehicleProvider } from './context/VehicleContext';
import { ThemeProvider } from './context/ThemeContext';
import { AppLayout } from './components/layout/AppLayout';
import { SimpleHome } from './pages/SimpleHome';
import { Vehicles } from './pages/Vehicles';
import { Auth } from './pages/Auth';
import { Loader2 } from 'lucide-react';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, isDemoUser } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-red-600 gap-3">
        <Loader2 className="w-8 h-8 animate-spin" />
        <p className="text-xs text-slate-500 font-semibold">Carregando AutoFuel...</p>
      </div>
    );
  }

  if (!user && !isDemoUser) {
    return <Navigate to="/auth" replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <VehicleProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/auth" element={<Auth />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<SimpleHome />} />
                <Route path="vehicles" element={<Vehicles />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </VehicleProvider>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
