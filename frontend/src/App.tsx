import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { AppLayout } from './layouts/AppLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { ClientLayout } from './layouts/ClientLayout';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { ToastContainer } from './components/ui/ToastContainer';
import { SignupPage } from './pages/SignupPage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { AIAnalysisPage } from './pages/AIAnalysisPage';
import { ReconciliationPage } from './pages/ReconciliationPage';
import { AnomalyDetectionPage } from './pages/AnomalyDetectionPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { ClientFilesPage } from './pages/ClientFilesPage';
import { TaxCalendarPage } from './pages/TaxCalendarPage';
import { ClientRequestsPage } from './pages/ClientRequestsPage';
import { ValidationCenterPage } from './pages/ValidationCenterPage';
import { ReportsPage } from './pages/ReportsPage';
import { ActivityLogsPage } from './pages/ActivityLogsPage';
import { SettingsPage } from './pages/SettingsPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminAccountantsPage } from './pages/admin/AdminAccountantsPage';
import { AdminClientsPage } from './pages/admin/AdminClientsPage';
import { AdminRolesPage } from './pages/admin/AdminRolesPage';
import { AdminMonitoringPage } from './pages/admin/AdminMonitoringPage';
import { AdminSystemSettingsPage } from './pages/admin/AdminSystemSettingsPage';
import { ClientDashboardPage } from './pages/client/ClientDashboardPage';
import { ClientMyRequestsPage } from './pages/client/ClientMyRequestsPage';
import { ClientNewRequestPage } from './pages/client/ClientNewRequestPage';
import { ClientMyDocumentsPage } from './pages/client/ClientMyDocumentsPage';
import { ClientObligationsPage } from './pages/client/ClientObligationsPage';
import { ClientMissingDocumentsPage } from './pages/client/ClientMissingDocumentsPage';
import { ClientTrackingPage } from './pages/client/ClientTrackingPage';
import { ClientMessagesPage } from './pages/client/ClientMessagesPage';
import { ClientProfilePage } from './pages/client/ClientProfilePage';
import { InvoicingDashboardPage } from './pages/client/invoicing/InvoicingDashboardPage';
import { SalesInvoicesPage } from './pages/client/invoicing/SalesInvoicesPage';
import { CreateInvoicePage } from './pages/client/invoicing/CreateInvoicePage';
import { QuotesPage } from './pages/client/invoicing/QuotesPage';
import { DeliveryNotesPage } from './pages/client/invoicing/DeliveryNotesPage';
import { CreditNotesPage } from './pages/client/invoicing/CreditNotesPage';
import { InvoicingCustomersPage } from './pages/client/invoicing/InvoicingCustomersPage';
import { InvoicingSuppliersPage } from './pages/client/invoicing/InvoicingSuppliersPage';
import { InvoicingProductsPage } from './pages/client/invoicing/InvoicingProductsPage';
import { InvoicingPaymentsPage } from './pages/client/invoicing/InvoicingPaymentsPage';
import { SalesJournalPage } from './pages/client/invoicing/SalesJournalPage';
import { InvoicingSettingsPage } from './pages/client/invoicing/InvoicingSettingsPage';
import { getHomeRouteForRole } from './utils/auth';

const FallbackRedirect: React.FC = () => {
  const { isAuthenticated, currentUser } = useApp();
  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getHomeRouteForRole(currentUser.role)} replace />;
};

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />

          {/* Accountant Routes (preserved) */}
          <Route
            element={
              <ProtectedRoute allowedRoles={['accountant']}>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<DashboardPage />} />
            <Route path="/ai-analysis" element={<AIAnalysisPage />} />
            <Route path="/reconciliation" element={<ReconciliationPage />} />
            <Route path="/anomalies" element={<AnomalyDetectionPage />} />
            <Route path="/documents" element={<DocumentsPage />} />
            <Route path="/client-files" element={<ClientFilesPage />} />
            <Route path="/calendar" element={<TaxCalendarPage />} />
            <Route path="/requests" element={<ClientRequestsPage />} />
            <Route path="/validation" element={<ValidationCenterPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/activity-logs" element={<ActivityLogsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>

          {/* Admin Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboardPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="accountants" element={<AdminAccountantsPage />} />
            <Route path="clients" element={<AdminClientsPage />} />
            <Route path="roles" element={<AdminRolesPage />} />
            <Route path="monitoring" element={<AdminMonitoringPage />} />
            <Route path="settings" element={<AdminSystemSettingsPage />} />
          </Route>

          {/* Client Routes */}
          <Route
            path="/client"
            element={
              <ProtectedRoute allowedRoles={['client']}>
                <ClientLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<ClientDashboardPage />} />
            <Route path="requests" element={<ClientMyRequestsPage />} />
            <Route path="new-request" element={<ClientNewRequestPage />} />
            <Route path="documents" element={<ClientMyDocumentsPage />} />
            <Route path="obligations" element={<ClientObligationsPage />} />
            <Route path="missing-documents" element={<ClientMissingDocumentsPage />} />
            <Route path="tracking" element={<ClientTrackingPage />} />
            <Route path="messages" element={<ClientMessagesPage />} />
            <Route path="profile" element={<ClientProfilePage />} />
            <Route path="settings" element={<Navigate to="/client/profile" replace />} />
            <Route path="invoicing" element={<InvoicingDashboardPage />} />
            <Route path="invoicing/invoices" element={<SalesInvoicesPage />} />
            <Route path="invoicing/new" element={<CreateInvoicePage />} />
            <Route path="invoicing/edit/:id" element={<CreateInvoicePage />} />
            <Route path="invoicing/quotes" element={<QuotesPage />} />
            <Route path="invoicing/delivery-notes" element={<DeliveryNotesPage />} />
            <Route path="invoicing/credit-notes" element={<CreditNotesPage />} />
            <Route path="invoicing/customers" element={<InvoicingCustomersPage />} />
            <Route path="invoicing/suppliers" element={<InvoicingSuppliersPage />} />
            <Route path="invoicing/products" element={<InvoicingProductsPage />} />
            <Route path="invoicing/payments" element={<InvoicingPaymentsPage />} />
            <Route path="invoicing/journal" element={<SalesJournalPage />} />
            <Route path="invoicing/settings" element={<InvoicingSettingsPage />} />
          </Route>

          <Route path="*" element={<FallbackRedirect />} />
        </Routes>
      </BrowserRouter>
      <ToastContainer />
    </AppProvider>
  );
}

export default App;
