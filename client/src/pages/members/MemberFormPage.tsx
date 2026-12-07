import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { PageHeader, Skeleton } from '@/components/ui/DataTable';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

export function MemberFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { gym } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [form, setForm] = useState({
    fullName: '',
    gender: 'male',
    dateOfBirth: '',
    mobile: '',
    email: '',
    address: '',
    city: '',
    emergencyName: '',
    emergencyPhone: '',
    emergencyRelationship: '',
    heightCm: '',
    weightKg: '',
    assignedTrainerId: '',
    joiningSource: 'Walk-in',
    medicalNotes: '',
    internalNotes: '',
    whatsappConsent: true,
    planId: '',
    startDate: dayjs().format('YYYY-MM-DD'),
    discount: '0',
    amountPaid: '0',
    paymentMethod: 'cash',
    transactionReference: '',
  });

  const { data: existingData, isLoading: loadingMember } = useQuery({
    queryKey: ['member-edit', id],
    queryFn: async () => (await api.get(`/members/${id}`)).data.data,
    enabled: isEdit,
  });

  const { data: plans = [] } = useQuery({
    queryKey: ['plans-active'],
    queryFn: async () => (await api.get('/plans')).data.data,
  });

  const { data: trainers = [] } = useQuery({
    queryKey: ['trainers-list'],
    queryFn: async () => (await api.get('/trainers')).data.data,
  });

  useEffect(() => {
    if (existingData?.member) {
      const m = existingData.member;
      setForm((prev) => ({
        ...prev,
        fullName: m.fullName || '',
        gender: m.gender || 'male',
        dateOfBirth: m.dateOfBirth ? dayjs(m.dateOfBirth).format('YYYY-MM-DD') : '',
        mobile: m.mobile || '',
        email: m.email || '',
        address: m.address || '',
        city: m.city || '',
        emergencyName: m.emergencyContact?.name || '',
        emergencyPhone: m.emergencyContact?.phone || '',
        emergencyRelationship: m.emergencyContact?.relationship || '',
        heightCm: m.heightCm ? String(m.heightCm) : '',
        weightKg: m.weightKg ? String(m.weightKg) : '',
        assignedTrainerId: m.assignedTrainerId?._id || m.assignedTrainerId || '',
        joiningSource: m.joiningSource || 'Walk-in',
        medicalNotes: m.medicalNotes || '',
        internalNotes: m.internalNotes || '',
        whatsappConsent: m.communicationConsent?.whatsapp ?? true,
      }));
    }
  }, [existingData]);

  const computedAge = useMemo(() => {
    if (!form.dateOfBirth) return null;
    const years = dayjs().diff(dayjs(form.dateOfBirth), 'year');
    return years >= 0 ? years : null;
  }, [form.dateOfBirth]);

  const computedBmi = useMemo(() => {
    const h = Number(form.heightCm);
    const w = Number(form.weightKg);
    if (!h || !w || h <= 0 || w <= 0) return null;
    return Math.round((w / ((h / 100) * (h / 100))) * 10) / 10;
  }, [form.heightCm, form.weightKg]);

  const selectedPlan = useMemo(
    () => plans.find((p: { _id: string }) => p._id === form.planId),
    [plans, form.planId]
  );

  const paymentCalc = useMemo(() => {
    if (!selectedPlan) return { total: 0, final: 0, balance: 0 };
    const total = Number(selectedPlan.price) + Number(selectedPlan.joiningFee || 0);
    const discount = Math.min(total, Number(form.discount || 0));
    const final = Math.max(0, total - discount);
    const paid = Math.min(final, Number(form.amountPaid || 0));
    const balance = Math.max(0, final - paid);
    return { total, final, balance };
  }, [selectedPlan, form.discount, form.amountPaid]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        fullName: form.fullName,
        gender: form.gender,
        dateOfBirth: form.dateOfBirth || null,
        mobile: form.mobile,
        email: form.email || '',
        address: form.address,
        city: form.city,
        emergencyContact: {
          name: form.emergencyName,
          phone: form.emergencyPhone,
          relationship: form.emergencyRelationship,
        },
        heightCm: form.heightCm ? Number(form.heightCm) : null,
        weightKg: form.weightKg ? Number(form.weightKg) : null,
        assignedTrainerId: form.assignedTrainerId || null,
        joiningSource: form.joiningSource,
        medicalNotes: form.medicalNotes,
        internalNotes: form.internalNotes,
        communicationConsent: { whatsapp: form.whatsappConsent, email: true, sms: true },
      };

      if (!isEdit && form.planId) {
        payload.planId = form.planId;
        payload.startDate = form.startDate;
        payload.discount = Number(form.discount || 0);
        payload.amountPaid = Number(form.amountPaid || 0);
        payload.paymentMethod = form.paymentMethod;
        payload.transactionReference = form.transactionReference;
      }

      return isEdit ? api.put(`/members/${id}`, payload) : api.post('/members', payload);
    },
    onSuccess: (res) => {
      toast({
        type: 'success',
        title: isEdit ? 'Member updated' : 'Member registered',
      });
      qc.invalidateQueries({ queryKey: ['members'] });
      const targetId = isEdit ? id : res.data.data.member._id;
      navigate(`/members/${targetId}`);
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Save failed', description: getErrorMessage(err) });
    },
  });

  if (isEdit && loadingMember) {
    return <Skeleton className="h-96" />;
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader
        title={isEdit ? 'Edit Member' : 'Register New Member'}
        subtitle="Complete personal, emergency, body metrics, and initial membership details"
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Button>
        }
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate();
        }}
        className="space-y-6"
      >
        <Card>
          <CardHeader title="Personal Information" />
          <CardBody className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Input
              label="Full Name"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
            <Input
              label="Mobile Number"
              required
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
            />
            <Input
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <Select
              label="Gender"
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </Select>
            <Input
              label="Date of Birth"
              type="date"
              hint={computedAge !== null ? `Calculated Age: ${computedAge} years` : undefined}
              value={form.dateOfBirth}
              onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
            />
            <Input
              label="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
            <div className="sm:col-span-2 lg:col-span-3">
              <Input
                label="Address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Emergency & Body Information" />
          <CardBody className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Emergency Contact Name"
              value={form.emergencyName}
              onChange={(e) => setForm({ ...form, emergencyName: e.target.value })}
            />
            <Input
              label="Emergency Phone"
              value={form.emergencyPhone}
              onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })}
            />
            <Input
              label="Relationship"
              placeholder="Spouse / Parent / Friend"
              value={form.emergencyRelationship}
              onChange={(e) => setForm({ ...form, emergencyRelationship: e.target.value })}
            />
            <Input
              label="Height (cm)"
              type="number"
              value={form.heightCm}
              onChange={(e) => setForm({ ...form, heightCm: e.target.value })}
            />
            <Input
              label="Weight (kg)"
              type="number"
              step="0.1"
              value={form.weightKg}
              onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
            />
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 flex flex-col justify-center">
              <span className="text-[11px] font-medium text-slate-500">Auto-Calculated BMI</span>
              <span className="text-lg font-bold text-slate-900">
                {computedBmi !== null ? computedBmi : '—'}
              </span>
            </div>
          </CardBody>
        </Card>

        {!isEdit && (
          <Card>
            <CardHeader
              title="Initial Membership & Payment (Optional)"
              subtitle="Only recorded payments count toward collected revenue"
            />
            <CardBody className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Select
                  label="Membership Plan"
                  value={form.planId}
                  onChange={(e) => {
                    const p = plans.find((x: { _id: string }) => x._id === e.target.value);
                    setForm({
                      ...form,
                      planId: e.target.value,
                      amountPaid: p ? String(p.price + (p.joiningFee || 0)) : '0',
                    });
                  }}
                >
                  <option value="">-- Assign Later --</option>
                  {plans.map((p: { _id: string; name: string; price: number; durationDays: number }) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.durationDays}d) - {formatCurrency(p.price, gym?.currency, gym?.currencySymbol)}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Start Date"
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                />
                <Select
                  label="Assigned Trainer"
                  value={form.assignedTrainerId}
                  onChange={(e) => setForm({ ...form, assignedTrainerId: e.target.value })}
                >
                  <option value="">-- None --</option>
                  {trainers.map((t: { _id: string; name: string }) => (
                    <option key={t._id} value={t._id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </div>

              {selectedPlan && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
                  <Input
                    label="Discount"
                    type="number"
                    min="0"
                    value={form.discount}
                    onChange={(e) => setForm({ ...form, discount: e.target.value })}
                  />
                  <Input
                    label="Amount Paid Now"
                    type="number"
                    min="0"
                    value={form.amountPaid}
                    onChange={(e) => setForm({ ...form, amountPaid: e.target.value })}
                  />
                  <Select
                    label="Payment Method"
                    value={form.paymentMethod}
                    onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </Select>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
                    <p className="text-[11px] text-slate-500">
                      Final: {formatCurrency(paymentCalc.final, gym?.currency, gym?.currencySymbol)}
                    </p>
                    <p className="text-sm font-bold text-rose-600 mt-0.5">
                      Due: {formatCurrency(paymentCalc.balance, gym?.currency, gym?.currencySymbol)}
                    </p>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        )}

        <Card>
          <CardHeader title="Additional Notes & Preferences" />
          <CardBody className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Joining Source"
              value={form.joiningSource}
              onChange={(e) => setForm({ ...form, joiningSource: e.target.value })}
            >
              <option value="Walk-in">Walk-in</option>
              <option value="Instagram">Instagram</option>
              <option value="Google Maps">Google Maps</option>
              <option value="Referral">Referral</option>
              <option value="Website">Website</option>
            </Select>
            <div className="flex items-center gap-2 pt-5">
              <input
                id="wa-consent"
                type="checkbox"
                checked={form.whatsappConsent}
                onChange={(e) => setForm({ ...form, whatsappConsent: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-brand-600"
              />
              <label htmlFor="wa-consent" className="text-xs font-medium text-slate-700">
                Member consents to WhatsApp reminders & birthday wishes
              </label>
            </div>
            <Textarea
              label="Medical Notes"
              value={form.medicalNotes}
              onChange={(e) => setForm({ ...form, medicalNotes: e.target.value })}
            />
            <Textarea
              label="Internal Admin Notes"
              value={form.internalNotes}
              onChange={(e) => setForm({ ...form, internalNotes: e.target.value })}
            />
          </CardBody>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => navigate(-1)}>
            Cancel
          </Button>
          <Button type="submit" loading={saveMutation.isPending}>
            {isEdit ? 'Save Changes' : 'Register Member'}
          </Button>
        </div>
      </form>
    </div>
  );
}
