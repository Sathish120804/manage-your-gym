import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);

export { dayjs };

export function calculateAge(dob?: Date | string | null, tz = 'Asia/Kolkata'): number | null {
  if (!dob) return null;
  const birth = dayjs(dob).tz(tz);
  if (!birth.isValid()) return null;
  const now = dayjs().tz(tz);
  const years = now.diff(birth, 'year');
  return years >= 0 ? years : null;
}

export function calculateBMI(heightCm?: number | null, weightKg?: number | null): number | null {
  if (!heightCm || !weightKg || heightCm <= 0 || weightKg <= 0) return null;
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  return Math.round(bmi * 10) / 10;
}

export function getBMICategory(bmi: number | null): string | null {
  if (bmi === null) return null;
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
}

export function getTodayBounds(tz = 'Asia/Kolkata'): {
  dateStr: string;
  start: Date;
  end: Date;
} {
  const now = dayjs().tz(tz);
  return {
    dateStr: now.format('YYYY-MM-DD'),
    start: now.startOf('day').toDate(),
    end: now.endOf('day').toDate(),
  };
}

export function getMonthBounds(tz = 'Asia/Kolkata', referenceDate?: Date): {
  start: Date;
  end: Date;
  label: string;
} {
  const ref = (referenceDate ? dayjs(referenceDate) : dayjs()).tz(tz);
  return {
    start: ref.startOf('month').toDate(),
    end: ref.endOf('month').toDate(),
    label: ref.format('MMM YYYY'),
  };
}

export function getWeekBounds(tz = 'Asia/Kolkata'): { start: Date; end: Date } {
  const now = dayjs().tz(tz);
  return {
    start: now.startOf('week').toDate(),
    end: now.endOf('week').toDate(),
  };
}

export function getYearBounds(tz = 'Asia/Kolkata'): { start: Date; end: Date } {
  const now = dayjs().tz(tz);
  return {
    start: now.startOf('year').toDate(),
    end: now.endOf('year').toDate(),
  };
}

export function formatCurrency(amount: number, currency = 'INR', symbol = '₹'): string {
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${symbol}${amount.toFixed(2)}`;
  }
}
