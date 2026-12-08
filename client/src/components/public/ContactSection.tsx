import React from 'react';
import { Mail, MessageCircle, Phone, User } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export const OFFICIAL_CONTACT = {
  person: 'Sathish Arunachalam',
  email: 'sathisharunachalam1208@gmail.com',
  phoneDisplay: '9940816288',
  emailHref: 'mailto:sathisharunachalam1208@gmail.com',
  phoneHref: 'tel:+919940812628',
  whatsappHref: 'https://wa.me/919940812628',
};

export function ContactSection() {
  return (
    <section id="contact" className="py-16 bg-white border-t border-slate-200/70">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-navy-900 text-white p-8 sm:p-10 shadow-lg grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Let&apos;s Build the Right Solution for Your Gym.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Have questions, need customization or want to understand how Manage Your Gym works? Let&apos;s talk.
            </p>
            <div className="space-y-2 text-xs text-slate-300 pt-2">
              <p className="flex items-center gap-2">
                <User className="h-4 w-4 text-brand-400" />
                <span>Contact Person: <strong className="text-white">{OFFICIAL_CONTACT.person}</strong></span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-brand-400" />
                <a href={OFFICIAL_CONTACT.emailHref} className="hover:text-white underline">
                  {OFFICIAL_CONTACT.email}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-brand-400" />
                <a href={OFFICIAL_CONTACT.phoneHref} className="hover:text-white underline">
                  {OFFICIAL_CONTACT.phoneDisplay}
                </a>
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3">
            <a href={OFFICIAL_CONTACT.emailHref} className="w-full">
              <Button className="w-full justify-center" size="lg">
                <Mail className="h-4 w-4" /> Email Us
              </Button>
            </a>
            <a href={OFFICIAL_CONTACT.phoneHref} className="w-full">
              <Button variant="outline" className="w-full justify-center bg-white text-slate-900 hover:bg-slate-100" size="lg">
                <Phone className="h-4 w-4" /> Call Us
              </Button>
            </a>
            <a
              href={OFFICIAL_CONTACT.whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="w-full"
            >
              <Button className="w-full justify-center bg-emerald-600 hover:bg-emerald-700 text-white" size="lg">
                <MessageCircle className="h-4 w-4" /> WhatsApp Us
              </Button>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
