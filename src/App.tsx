import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider } from './contexts/AuthContext';
import { isSupabaseConfigured } from './lib/supabase';
import { Layout } from './components/Layout';
import { DashboardLayout } from './components/Sidebar';
import { ProtectedRoute } from './components/ProtectedRoute';

import Landing from './pages/Landing';
import Doctors from './pages/Doctors';
import ClinicPage from './pages/ClinicPage';
import TokenTracker from './pages/TokenTracker';
import MyAppointments from './pages/MyAppointments';
import Login from './pages/Login';
import AuthCallback from './pages/AuthCallback';

const DashboardHome = lazy(() => import('./pages/dashboard/DashboardHome'));
const QRGenerator = lazy(() => import('./pages/dashboard/QRGenerator'));
const PrescriptionBuilder = lazy(() => import('./pages/dashboard/PrescriptionBuilder'));
const Settings = lazy(() => import('./pages/dashboard/Settings'));

function RouteLoader() {
  return (
    <div className="flex h-[50vh] items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
    </div>
  );
}

function SetupRequired() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="card max-w-lg w-full space-y-4">
        <h1 className="text-xl font-bold text-slate-900">Supabase Configuration Required</h1>
        <p className="text-sm text-slate-600">
          Copy <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">.env.example</code> to{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">.env</code> and provide your project credentials:
        </p>
        <pre className="rounded-lg bg-slate-900 p-4 text-xs text-teal-300 overflow-x-auto">
{`VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key`}
        </pre>
        <p className="text-xs text-slate-500">
          Restart the Vite dev server after creating <code className="font-mono">.env</code>.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  if (!isSupabaseConfigured) {
    return <SetupRequired />;
  }

  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public & Patient Portal */}
          <Route element={<Layout />}>
            <Route path="/" element={<Landing />} />
            <Route path="/doctors" element={<Doctors />} />
            <Route path="/clinic/:doctorId" element={<ClinicPage />} />
            <Route path="/token/:appointmentId" element={<TokenTracker />} />
            <Route path="/login" element={<Login />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route
              path="/my-appointments"
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <MyAppointments />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Doctor & Receptionist Desktop Dashboard */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['doctor', 'receptionist']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route
              index
              element={
                <Suspense fallback={<RouteLoader />}>
                  <DashboardHome />
                </Suspense>
              }
            />
            <Route
              path="qr"
              element={
                <Suspense fallback={<RouteLoader />}>
                  <QRGenerator />
                </Suspense>
              }
            />
            <Route
              path="prescribe/:appointmentId"
              element={
                <Suspense fallback={<RouteLoader />}>
                  <PrescriptionBuilder />
                </Suspense>
              }
            />
            <Route
              path="settings"
              element={
                <Suspense fallback={<RouteLoader />}>
                  <Settings />
                </Suspense>
              }
            />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
