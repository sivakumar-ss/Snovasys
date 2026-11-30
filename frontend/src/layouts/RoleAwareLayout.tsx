import { PageLoader } from '@/components/ui/PageLoader'
import { RootLayout } from '@/layouts/RootLayout'
import { UserLayout } from '@/layouts/UserLayout'
import { OrganizerLayout } from '@/layouts/OrganizerLayout'
import { AdminLayout } from '@/layouts/AdminLayout'
import { useAuth } from '@/hooks/use-auth'

export function RoleAwareLayout() {
  const { user, status } = useAuth()

  if (status === 'loading') {
    return <PageLoader label="Loading" />
  }

  if (!user) {
    return <RootLayout />
  }

  if (user.role === 'ORGANIZER') return <OrganizerLayout />
  if (user.role === 'ADMIN') return <AdminLayout />
  return <UserLayout />
}
