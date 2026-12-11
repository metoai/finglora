import { Metadata } from 'next';
import AdminPortal from '@/components/surfaces/admin/AdminPortal';

export const metadata: Metadata = {
  title: 'Admin Command Console — Finglora',
  description: 'Manage users, manicure catalog, email deliverability, and system health for Finglora.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminPage() {
  return <AdminPortal />;
}
