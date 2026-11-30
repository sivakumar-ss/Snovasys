import { Navigate, Outlet } from 'react-router-dom'

import { PageLoader } from '@/components/ui/PageLoader'
import { useAuth } from '@/hooks/use-auth'

export function RoleGuard({ roles }: { roles: Array<'USER' | 'ORGANIZER' | 'ADMIN'> }) {
  const { user, status } = useAuth()

  if (status === 'loading') {
    return <PageLoader label="Checking permissions" />
  }

  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/forbidden" replace />
  }

  return <Outlet />
}
