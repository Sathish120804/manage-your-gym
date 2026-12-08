import React, { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { api, getErrorMessage } from '@/lib/api';

const GYM_TYPES = [
  'General Fitness Gym',
  'Personal Training Studio',
  'Fitness Centre',
  'Multi-Branch Gym',
  'Other',
];

const ENQUIRY_TYPES = [
  '14-Day Free Trial',
  'Custom Dashboard',
  'Member Management Customization',
  'Attendance / Biometric Integration',
  'WhatsApp Integration',
  'Payment Integration',
  'Multi-Branch Management',
  'Custom Reports',
  'Other',
];

export function CustomizationEnquiryForm({
  source = 'homepage',
  defaultInterest = 'Custom Dashboard',
}: {
  source?: string;
  defaultInterest?: string;
}) {
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    gymName: '',
    email: '',
    phone: '',
    city: '',
    gymType: 'General Fitness Gym',
    enquiryType: defaultInterest,
    requirements: '',
    preferredContactMethod: 'WhatsApp',
    consent: false,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.consent) {
      toast({
        type: 'error',
        title: 'Consent required',
        description: 'Please agree to be contacted regarding your enquiry.',
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/platform-enquiries', { ...form, source });
      setSubmittedId(res.data.data.enquiryId);
      toast({
        type: 'success',
        title: 'Enquiry Received',
        description: res.data.message,
      });
    } catch (err) {
      toast({
        type: 'error',
        title: 'Could not send enquiry',
        description: getErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedId) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center space-y-3">
        <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
        <h3 className="text-lg font-bold text-emerald-950">
          Thank you for contacting Manage Your Gym!
        </h3>
        <p className="text-sm text-emerald-800 max-w-md mx-auto">
          Your enquiry (<strong>{submittedId}</strong>) has been received. Our team will get in touch with you via {form.preferredContactMethod}.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setSubmittedId(null);
            setForm((p) => ({ ...p, requirements: '' }));
          }}
        >
          Submit Another Enquiry
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5"
    >
      <div>
        <h3 className="text-xl font-bold text-slate-900">Tell Us What Your Gym Needs</h3>
        <p className="text-xs text-slate-500 mt-1">
          Have a feature request or want a customized gym management solution? Share your requirements and we will get in touch.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Your Name"
          required
          placeholder="Full name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <Input
          label="Gym / Business Name"
          required
          placeholder="e.g., IronForge Fitness"
          value={form.gymName}
          onChange={(e) => setForm({ ...form, gymName: e.target.value })}
        />
        <Input
          label="Email Address"
          type="email"
          required
          placeholder="you@yourgym.com"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <Input
          label="Mobile Number"
          required
          placeholder="+91 98765 43210"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />
        <Input
          label="City"
          placeholder="e.g., Chennai, Bengaluru"
          value={form.city}
          onChange={(e) => setForm({ ...form, city: e.target.value })}
        />
        <Select
          label="Type of Gym"
          value={form.gymType}
          onChange={(e) => setForm({ ...form, gymType: e.target.value })}
        >
          {GYM_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
        <Select
          label="What are you interested in?"
          value={form.enquiryType}
          onChange={(e) => setForm({ ...form, enquiryType: e.target.value })}
        >
          {ENQUIRY_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
        <Select
          label="Preferred Contact Method"
          value={form.preferredContactMethod}
          onChange={(e) => setForm({ ...form, preferredContactMethod: e.target.value })}
        >
          <option value="WhatsApp">WhatsApp</option>
          <option value="Phone">Phone</option>
          <option value="Email">Email</option>
        </Select>
      </div>

      <Textarea
        label="Describe your requirements"
        required
        placeholder="Tell us about your gym workflow, custom reports, integrations, or branch setup..."
        value={form.requirements}
        onChange={(e) => setForm({ ...form, requirements: e.target.value })}
      />

      <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
        <input
          type="checkbox"
          required
          checked={form.consent}
          onChange={(e) => setForm({ ...form, consent: e.target.checked })}
          className="h-4 w-4 rounded border-slate-300 text-brand-600"
        />
        <span>I agree to be contacted regarding my enquiry.</span>
      </label>

      <Button type="submit" size="lg" className="w-full sm:w-auto" loading={submitting} disabled={submitting}>
        <Send className="h-4 w-4" /> Send Enquiry
      </Button>
    </form>
  );
}
