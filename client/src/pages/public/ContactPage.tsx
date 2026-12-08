import React from 'react';
import { ContactSection } from '@/components/public/ContactSection';
import { CustomizationEnquiryForm } from '@/components/public/CustomizationEnquiryForm';
import { usePageMeta } from '@/lib/seo';

export function ContactPage() {
  usePageMeta(
    'Contact – Manage Your Gym',
    'Contact Sathish Arunachalam for Manage Your Gym demos, customization, and support.'
  );

  return (
    <div className="bg-slate-50">
      <ContactSection />
      <section className="py-12 pb-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <CustomizationEnquiryForm source="contact" />
        </div>
      </section>
    </div>
  );
}
