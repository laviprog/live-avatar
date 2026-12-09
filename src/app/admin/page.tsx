import { redirect } from 'next/navigation';
import { AdminPanel } from '@/components/AdminPanel';
import { getCurrentUser } from '@/lib/auth/session';
import { isAdmin } from '@/lib/auth/users';

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }
  if (!isAdmin(user)) {
    redirect('/');
  }

  return <AdminPanel currentUserEmail={user.email} />;
}
