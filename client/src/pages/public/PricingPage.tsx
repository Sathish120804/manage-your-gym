import React from 'react';
import { PricingSection } from '@/components/public/PricingSection';
import { usePageMeta } from '@/lib/seo';

export function PricingPage() {
  usePageMeta(
    'Pricing – Manage Your Gym',
    'Simple, transparent subscription pricing for gym owners: Monthly ₹1,000, Six Months ₹5,000, or Yearly ₹10,000.'
  );

  return (
    <div>
      <PricingSection showFaq={true} />
    </div>
  );
}
