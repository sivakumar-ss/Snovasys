import { Route, Routes } from 'react-router-dom'

import { ScrollToTop } from '@/components/ScrollToTop'
import { AuthGuard } from '@/components/AuthGuard'
import { RoleGuard } from '@/components/RoleGuard'
import { AdminLayout } from '@/layouts/AdminLayout'
import { AuthLayout } from '@/layouts/AuthLayout'
import { OrganizerLayout } from '@/layouts/OrganizerLayout'
import { RoleAwareLayout } from '@/layouts/RoleAwareLayout'
import { RootLayout } from '@/layouts/RootLayout'
import { AccountPage } from '@/pages/AccountPage'
import { AdminDashboardPage } from '@/pages/AdminDashboardPage'
import { AdminReconciliationPage } from '@/pages/AdminReconciliationPage'
import { BookingDetailPage } from '@/pages/BookingDetailPage'
import { CreateEventPage } from '@/pages/CreateEventPage'
import { EventDetailPage } from '@/pages/EventDetailPage'
import { EventsPage } from '@/pages/EventsPage'
import { ForbiddenPage } from '@/pages/ForbiddenPage'
import { HoldConfirmationPage } from '@/pages/HoldConfirmationPage'
import { HomePage } from '@/pages/HomePage'
import { LoginPage } from '@/pages/LoginPage'
import { MyBookingsPage } from '@/pages/MyBookingsPage'
import { MyHoldsPage } from '@/pages/MyHoldsPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { OrganizerDashboardPage } from '@/pages/OrganizerDashboardPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { UserDashboardPage } from '@/pages/UserDashboardPage'

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        {/* Public home */}
        <Route element={<RootLayout />}>
          <Route index element={<HomePage />} />
          <Route path="forbidden" element={<ForbiddenPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Auth */}
        <Route element={<AuthLayout />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
        </Route>

        {/* Events: role-aware layout keeps sidebar stable for authenticated users */}
        <Route element={<RoleAwareLayout />}>
          <Route path="events" element={<EventsPage />} />
          <Route path="events/:id" element={<EventDetailPage />} />
        </Route>

        {/* User area */}
        <Route element={<AuthGuard />}>
          <Route element={<RoleAwareLayout />}>
            <Route path="dashboard" element={<UserDashboardPage />} />
            <Route path="account" element={<AccountPage />} />
            <Route path="holds" element={<MyHoldsPage />} />
            <Route path="holds/:holdId" element={<HoldConfirmationPage />} />
            <Route path="bookings" element={<MyBookingsPage />} />
            <Route path="bookings/:id" element={<BookingDetailPage />} />
          </Route>
        </Route>

        {/* Organizer area */}
        <Route element={<RoleGuard roles={['ORGANIZER', 'ADMIN']} />}>
          <Route element={<OrganizerLayout />}>
            <Route path="organizer" element={<OrganizerDashboardPage />} />
            <Route path="events/new" element={<CreateEventPage />} />
          </Route>
        </Route>

        {/* Admin area */}
        <Route element={<RoleGuard roles={['ADMIN']} />}>
          <Route element={<AdminLayout />}>
            <Route path="admin" element={<AdminDashboardPage />} />
            <Route path="admin/reconciliation" element={<AdminReconciliationPage />} />
          </Route>
        </Route>
      </Routes>
    </>
  )
}
