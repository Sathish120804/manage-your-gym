import mongoose from 'mongoose';
import { Expense } from '../models/Expense';
import { Membership } from '../models/Membership';
import { Payment } from '../models/Payment';

export interface FinancialSummary {
  grossCollections: number;
  refunds: number;
  netCollections: number;
  totalExpenses: number;
  netOperatingResult: number;
  outstandingDues: number;
}

export async function calculateFinancialSummary(
  gymId: string | mongoose.Types.ObjectId,
  startDate?: Date,
  endDate?: Date
): Promise<FinancialSummary> {
  const gymObjId = typeof gymId === 'string' ? new mongoose.Types.ObjectId(gymId) : gymId;
  const dateFilter =
    startDate && endDate ? { $gte: startDate, $lte: endDate } : undefined;

  const paymentMatch: Record<string, unknown> = { gymId: gymObjId };
  if (dateFilter) paymentMatch.paymentDate = dateFilter;

  const expenseMatch: Record<string, unknown> = { gymId: gymObjId, isDeleted: false };
  if (dateFilter) expenseMatch.transactionDate = dateFilter;

  const [paymentAgg, expenseAgg, duesAgg] = await Promise.all([
    Payment.aggregate([
      { $match: paymentMatch },
      {
        $group: {
          _id: '$type',
          total: {
            $sum: {
              $cond: [
                { $in: ['$status', ['paid', 'partially_paid', 'refunded']] },
                '$amount',
                0,
              ],
            },
          },
        },
      },
    ]),
    Expense.aggregate([
      { $match: expenseMatch },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Membership.aggregate([
      {
        $match: {
          gymId: gymObjId,
          outstandingBalance: { $gt: 0 },
          status: { $in: ['active', 'expired', 'frozen'] },
        },
      },
      { $group: { _id: null, total: { $sum: '$outstandingBalance' } } },
    ]),
  ]);

  let grossCollections = 0;
  let refunds = 0;
  for (const row of paymentAgg) {
    if (row._id === 'payment' || row._id === 'advance') {
      grossCollections += row.total;
    } else if (row._id === 'refund') {
      refunds += row.total;
    } else if (row._id === 'adjustment') {
      grossCollections += row.total;
    }
  }

  const netCollections = Math.max(0, grossCollections - refunds);
  const totalExpenses = expenseAgg[0]?.total || 0;
  const netOperatingResult = netCollections - totalExpenses;
  const outstandingDues = duesAgg[0]?.total || 0;

  return {
    grossCollections,
    refunds,
    netCollections,
    totalExpenses,
    netOperatingResult,
    outstandingDues,
  };
}
