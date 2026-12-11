import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ToastProvider } from '@/components/ui/Toast';
import { PrivateRoute } from '@/components/guards/PrivateRoute';
import { PublicRoute } from '@/components/guards/PublicRoute';

// Auth pages
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';

// Role dashboards
import { ClientDashboard } from '@/pages/client/ClientDashboard';
import { ClientVehiclesPage } from '@/pages/client/ClientVehiclesPage';
import { ClientVehicleNewPage } from '@/pages/client/ClientVehicleNewPage';
import { ClientVehicleDetailPage } from '@/pages/client/ClientVehicleDetailPage';
import { ClientDiagnosticDetailPage } from '@/pages/client/ClientDiagnosticDetailPage';
import { ClientServicesPage } from '@/pages/client/ClientServicesPage';
import { ClientServiceDetailPage } from '@/pages/client/ClientServiceDetailPage';
import { ClientInvoicesPage } from '@/pages/client/ClientInvoicesPage';
import { WorkshopDashboard } from '@/pages/workshop/WorkshopDashboard';
import { WorkshopRequestsPage } from '@/pages/workshop/WorkshopRequestsPage';
import { WorkshopRequestDetailPage } from '@/pages/workshop/WorkshopRequestDetailPage';
import { WorkshopQuotationsPage } from '@/pages/workshop/WorkshopQuotationsPage';
import { WorkshopQuotationNewPage } from '@/pages/workshop/WorkshopQuotationNewPage';
import { WorkshopQuotationDetailPage } from '@/pages/workshop/WorkshopQuotationDetailPage';
import { WorkshopOrdersPage } from '@/pages/workshop/WorkshopOrdersPage';
import { WorkshopOrderDetailPage } from '@/pages/workshop/WorkshopOrderDetailPage';
import { WorkshopInvoicesPage } from '@/pages/workshop/WorkshopInvoicesPage';
import { WorkshopTechniciansPage } from '@/pages/workshop/WorkshopTechniciansPage';
import { WorkshopSupplierRequestsPage } from '@/pages/workshop/WorkshopSupplierRequestsPage';
import { TechnicianDashboard } from '@/pages/technician/TechnicianDashboard';
import { TechnicianOrderDetailPage } from '@/pages/technician/TechnicianOrderDetailPage';
import { SupplierDashboard } from '@/pages/supplier/SupplierDashboard';
import { SupplierProductsPage } from '@/pages/supplier/SupplierProductsPage';
import { SupplierQuotesPage } from '@/pages/supplier/SupplierQuotesPage';
import { AdminDashboard } from '@/pages/admin/AdminDashboard';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { AdminAuditPage } from '@/pages/admin/AdminAuditPage';
import { AdminDiagnosticsPage } from '@/pages/admin/AdminDiagnosticsPage';
import { AdminPlaceholderPage } from '@/pages/admin/AdminPlaceholderPage';
import { UnauthorizedPage } from '@/pages/UnauthorizedPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { ProfilePage } from '@/pages/ProfilePage';

// recharts (~290KB gzip) solo lo necesita SUPER_ADMIN en /admin/reports; se
// carga por separado para que el resto de roles no lo descarguen.
const AdminReportsPage = lazy(() =>
  import('@/pages/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage })),
);

function RouteLoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-muted">
      <div className="animate-spin h-8 w-8 border-4 border-brand-orange border-t-transparent rounded-full" />
    </div>
  );
}

const ROLE_HOME: Record<string, string> = {
  CLIENT: '/client',
  WORKSHOP_ADMIN: '/workshop',
  TECHNICIAN: '/technician',
  SUPPLIER_ADMIN: '/supplier',
  SUPER_ADMIN: '/admin',
};

function RoleRedirect() {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const home = ROLE_HOME[user.role] || '/login';
  return <Navigate to={home} replace />;
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
      <ToastProvider>
        <Routes>
          {/* Rutas públicas */}
          <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
          <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
          <Route path="/verify" element={<VerifyEmailPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />
          <Route path="/notifications" element={
            <PrivateRoute><NotificationsPage /></PrivateRoute>
          } />

          {/* Redirect raíz según rol */}
          <Route path="/" element={<RoleRedirect />} />

          {/* Cliente */}
          <Route path="/client" element={
            <PrivateRoute allowedRoles={['CLIENT']}><ClientDashboard /></PrivateRoute>
          } />
          <Route path="/client/vehicles" element={
            <PrivateRoute allowedRoles={['CLIENT']}><ClientVehiclesPage /></PrivateRoute>
          } />
          <Route path="/client/vehicles/new" element={
            <PrivateRoute allowedRoles={['CLIENT']}><ClientVehicleNewPage /></PrivateRoute>
          } />
          <Route path="/client/vehicles/:id" element={
            <PrivateRoute allowedRoles={['CLIENT']}><ClientVehicleDetailPage /></PrivateRoute>
          } />
          <Route path="/client/diagnostics/:id" element={
            <PrivateRoute allowedRoles={['CLIENT']}><ClientDiagnosticDetailPage /></PrivateRoute>
          } />
          <Route path="/client/services" element={
            <PrivateRoute allowedRoles={['CLIENT']}><ClientServicesPage /></PrivateRoute>
          } />
          <Route path="/client/services/:id" element={
            <PrivateRoute allowedRoles={['CLIENT']}><ClientServiceDetailPage /></PrivateRoute>
          } />
          <Route path="/client/invoices" element={
            <PrivateRoute allowedRoles={['CLIENT']}><ClientInvoicesPage /></PrivateRoute>
          } />
          <Route path="/client/profile" element={
            <PrivateRoute allowedRoles={['CLIENT']}><ProfilePage /></PrivateRoute>
          } />

          {/* Admin Taller */}
          <Route path="/workshop" element={
            <PrivateRoute allowedRoles={['WORKSHOP_ADMIN']}><WorkshopDashboard /></PrivateRoute>
          } />
          <Route path="/workshop/requests" element={
            <PrivateRoute allowedRoles={['WORKSHOP_ADMIN']}><WorkshopRequestsPage /></PrivateRoute>
          } />
          <Route path="/workshop/requests/:id" element={
            <PrivateRoute allowedRoles={['WORKSHOP_ADMIN']}><WorkshopRequestDetailPage /></PrivateRoute>
          } />
          <Route path="/workshop/quotations" element={
            <PrivateRoute allowedRoles={['WORKSHOP_ADMIN']}><WorkshopQuotationsPage /></PrivateRoute>
          } />
          <Route path="/workshop/quotations/new" element={
            <PrivateRoute allowedRoles={['WORKSHOP_ADMIN']}><WorkshopQuotationNewPage /></PrivateRoute>
          } />
          <Route path="/workshop/quotations/:id" element={
            <PrivateRoute allowedRoles={['WORKSHOP_ADMIN']}><WorkshopQuotationDetailPage /></PrivateRoute>
          } />
          <Route path="/workshop/supplier-requests" element={
            <PrivateRoute allowedRoles={['WORKSHOP_ADMIN']}><WorkshopSupplierRequestsPage /></PrivateRoute>
          } />
          <Route path="/workshop/orders" element={
            <PrivateRoute allowedRoles={['WORKSHOP_ADMIN']}><WorkshopOrdersPage /></PrivateRoute>
          } />
          <Route path="/workshop/orders/:id" element={
            <PrivateRoute allowedRoles={['WORKSHOP_ADMIN']}><WorkshopOrderDetailPage /></PrivateRoute>
          } />
          <Route path="/workshop/invoices" element={
            <PrivateRoute allowedRoles={['WORKSHOP_ADMIN']}><WorkshopInvoicesPage /></PrivateRoute>
          } />
          <Route path="/workshop/technicians" element={
            <PrivateRoute allowedRoles={['WORKSHOP_ADMIN']}><WorkshopTechniciansPage /></PrivateRoute>
          } />

          {/* Técnico */}
          <Route path="/technician" element={
            <PrivateRoute allowedRoles={['TECHNICIAN']}><TechnicianDashboard /></PrivateRoute>
          } />
          <Route path="/technician/orders/:id" element={
            <PrivateRoute allowedRoles={['TECHNICIAN']}><TechnicianOrderDetailPage /></PrivateRoute>
          } />
          <Route path="/technician/profile" element={
            <PrivateRoute allowedRoles={['TECHNICIAN']}><ProfilePage /></PrivateRoute>
          } />

          {/* Proveedor */}
          <Route path="/supplier" element={
            <PrivateRoute allowedRoles={['SUPPLIER_ADMIN']}><SupplierDashboard /></PrivateRoute>
          } />
          <Route path="/supplier/products" element={
            <PrivateRoute allowedRoles={['SUPPLIER_ADMIN']}><SupplierProductsPage /></PrivateRoute>
          } />
          <Route path="/supplier/quotes" element={
            <PrivateRoute allowedRoles={['SUPPLIER_ADMIN']}><SupplierQuotesPage /></PrivateRoute>
          } />

          {/* Super Admin */}
          <Route path="/admin" element={
            <PrivateRoute allowedRoles={['SUPER_ADMIN']}><AdminDashboard /></PrivateRoute>
          } />
          <Route path="/admin/users" element={
            <PrivateRoute allowedRoles={['SUPER_ADMIN']}><AdminUsersPage /></PrivateRoute>
          } />
          <Route path="/admin/workshops" element={
            <PrivateRoute allowedRoles={['SUPER_ADMIN']}><AdminPlaceholderPage title="Gestion de talleres" description="Aqui podras administrar los talleres registrados, aprobar nuevos y gestionar sus planes." sprint="Sprint 8" /></PrivateRoute>
          } />
          <Route path="/admin/suppliers" element={
            <PrivateRoute allowedRoles={['SUPER_ADMIN']}><AdminPlaceholderPage title="Gestion de proveedores" description="Aqui podras administrar los proveedores registrados y sus catalogos." sprint="Sprint 8" /></PrivateRoute>
          } />
          <Route path="/admin/diagnostics" element={
            <PrivateRoute allowedRoles={['SUPER_ADMIN']}><AdminDiagnosticsPage /></PrivateRoute>
          } />
          <Route path="/admin/reports" element={
            <PrivateRoute allowedRoles={['SUPER_ADMIN']}>
              <Suspense fallback={<RouteLoadingFallback />}>
                <AdminReportsPage />
              </Suspense>
            </PrivateRoute>
          } />
          <Route path="/admin/audit" element={
            <PrivateRoute allowedRoles={['SUPER_ADMIN']}><AdminAuditPage /></PrivateRoute>
          } />
          <Route path="/admin/settings" element={
            <PrivateRoute allowedRoles={['SUPER_ADMIN']}><AdminPlaceholderPage title="Configuracion" description="Aqui podras ajustar la configuracion global del sistema, notificaciones y parametros." sprint="Sprint 8" /></PrivateRoute>
          } />

          {/* 404 */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
