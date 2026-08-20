import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@/components/Toast';
import { AvailabilityView } from '@/components/AvailabilityView';
import { PublicView } from '@/components/PublicView';
import { BookingsView } from '@/components/BookingsView';
import { EmployeesView } from '@/components/EmployeesView';
import { LoginPage } from '@/components/LoginPage';
import { AppLayout, HomeRedirect, RequireAuth } from '@/components/AppLayout';
import { AuthProvider, useAuth } from '@/lib/AuthContext';

function LoginRoute() {
  const { user, loginUser } = useAuth();
  if (user) return <Navigate to={user.role === 'admin' ? '/admin/availability' : '/book'} replace />;
  return <LoginPage onLogin={loginUser} />;
}

function EmployeeHome() {
  const { user } = useAuth();
  if (!user) return null;
  return <PublicView employeeName={user.name} employeeId={user.employeeId} />;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginRoute />} />

            <Route element={<RequireAuth />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<HomeRedirect />} />

                <Route element={<RequireAuth role="admin" />}>
                  <Route path="/admin" element={<Navigate to="/admin/availability" replace />} />
                  <Route path="/admin/availability" element={<AvailabilityView />} />
                  <Route path="/admin/bookings" element={<BookingsView />} />
                  <Route path="/admin/employees" element={<EmployeesView />} />
                </Route>

                <Route element={<RequireAuth role="employee" />}>
                  <Route path="/book" element={<EmployeeHome />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
