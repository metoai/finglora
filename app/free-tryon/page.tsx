import type { Metadata } from 'next';
import { FreeTryOn } from '@/components/surfaces/customer/FreeTryOn';

export const metadata: Metadata = { title: 'Free Nail Try On | Finglora' };

export default function FreeTryOnPage() {
  return <FreeTryOn />;
}
