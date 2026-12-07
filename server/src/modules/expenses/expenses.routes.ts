import { Request, Response, Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { PERMISSIONS } from '../../config/permissions';
import { authenticate, requirePermission } from '../../middleware/auth.middleware';
import { upload } from '../../middleware/upload.middleware';
import { validate } from '../../middleware/validate.middleware';
import { Expense } from '../../models/Expense';
import { recordRequestAudit } from '../../services/audit.service';
import { calculateFinancialSummary } from '../../services/finance.service';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { getMonthBounds } from '../../utils/calculations';
import { escapeRegex, parsePagination } from '../../utils/pagination';

const router = Router();
router.use(authenticate);

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Rent',
  'Electricity',
  'Water',
  'Staff Salary',
  'Gym Equipment',
  'Maintenance',
  'Marketing',
  'Cleaning',
  'Internet',
  'Miscellaneous',
];

router.get(
  '/summary',
  requirePermission(PERMISSIONS.EXPENSES_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const gymId = new mongoose.Types.ObjectId(req.auth!.gymId);
    const tz = req.gym?.timezone || 'Asia/Kolkata';
    const month = getMonthBounds(tz);

    const [byCategory, financial] = await Promise.all([
      Expense.aggregate([
        {
          $match: {
            gymId,
            isDeleted: false,
            transactionDate: { $gte: month.start, $lte: month.end },
          },
        },
        { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
        { $sort: { total: -1 } },
      ]),
      calculateFinancialSummary(gymId, month.start, month.end),
    ]);

    return sendSuccess(res, {
      categories: DEFAULT_EXPENSE_CATEGORIES,
      monthlyByCategory: byCategory.map((c) => ({
        category: c._id,
        total: c.total,
        count: c.count,
      })),
      monthlyTotalExpenses: financial.totalExpenses,
      monthlyCollections: financial.netCollections,
      netOperatingResult: financial.netOperatingResult,
    });
  })
);

router.get(
  '/',
  requirePermission(PERMISSIONS.EXPENSES_VIEW),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip, search } = parsePagination(req);
    const filter: Record<string, unknown> = { gymId: req.auth!.gymId, isDeleted: false };

    if (typeof req.query.category === 'string' && req.query.category && req.query.category !== 'all') {
      filter.category = req.query.category;
    }
    if (typeof req.query.startDate === 'string' && typeof req.query.endDate === 'string') {
      filter.transactionDate = {
        $gte: new Date(req.query.startDate),
        $lte: new Date(req.query.endDate),
      };
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ title: rx }, { description: rx }, { vendorName: rx }, { category: rx }];
    }

    const [items, total] = await Promise.all([
      Expense.find(filter)
        .populate('recordedBy', 'name roleSlug')
        .sort({ transactionDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Expense.countDocuments(filter),
    ]);

    return sendSuccess(res, items, 'Expenses fetched', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

const expenseSchema = z.object({
  category: z.string().min(2).max(60),
  title: z.string().min(2).max(120),
  description: z.string().max(400).optional(),
  amount: z.coerce.number().positive(),
  paymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'other']).default('bank_transfer'),
  transactionDate: z.string().optional(),
  vendorName: z.string().max(120).optional(),
  editNote: z.string().max(200).optional(),
});

router.post(
  '/',
  requirePermission(PERMISSIONS.EXPENSES_MANAGE),
  validate(expenseSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof expenseSchema>;
    const expense = await Expense.create({
      gymId: req.auth!.gymId,
      branchId: req.auth!.branchId,
      category: body.category,
      title: body.title,
      description: body.description,
      amount: body.amount,
      paymentMethod: body.paymentMethod,
      transactionDate: body.transactionDate ? new Date(body.transactionDate) : new Date(),
      vendorName: body.vendorName,
      recordedBy: req.auth!.userId,
    });

    await recordRequestAudit(req, {
      action: 'expense.create',
      module: 'expenses',
      entityType: 'Expense',
      entityId: expense._id.toString(),
      description: `Recorded expense "${expense.title}" (${expense.category}) of ${expense.amount}`,
    });

    return sendSuccess(res, expense, 'Expense recorded', 201);
  })
);

router.put(
  '/:id',
  requirePermission(PERMISSIONS.EXPENSES_MANAGE),
  validate(expenseSchema.partial()),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof expenseSchema>;
    const expense = await Expense.findOne({
      _id: req.params.id,
      gymId: req.auth!.gymId,
      isDeleted: false,
    });
    if (!expense) throw new AppError('Expense not found', 404, 'EXPENSE_NOT_FOUND');

    expense.editHistory.push({
      editedBy: req.auth!.userId as never,
      editedAt: new Date(),
      previousAmount: expense.amount,
      previousCategory: expense.category,
      note: body.editNote || 'Updated expense record',
    });

    if (body.category !== undefined) expense.category = body.category;
    if (body.title !== undefined) expense.title = body.title;
    if (body.description !== undefined) expense.description = body.description;
    if (body.amount !== undefined) expense.amount = body.amount;
    if (body.paymentMethod !== undefined) expense.paymentMethod = body.paymentMethod;
    if (body.transactionDate !== undefined) {
      expense.transactionDate = new Date(body.transactionDate);
    }
    if (body.vendorName !== undefined) expense.vendorName = body.vendorName;

    await expense.save();

    await recordRequestAudit(req, {
      action: 'expense.update',
      module: 'expenses',
      entityType: 'Expense',
      entityId: expense._id.toString(),
      description: `Edited expense "${expense.title}" (new amount: ${expense.amount})`,
    });

    return sendSuccess(res, expense, 'Expense updated with audit history');
  })
);

router.post(
  '/:id/receipt',
  requirePermission(PERMISSIONS.EXPENSES_MANAGE),
  upload.single('receipt'),
  asyncHandler(async (req: Request, res: Response) => {
    if (!req.file) throw new AppError('Receipt file is required', 400, 'FILE_REQUIRED');
    const receiptUrl = `/api/files/${req.auth!.gymId}/${req.file.filename}`;
    const expense = await Expense.findOneAndUpdate(
      { _id: req.params.id, gymId: req.auth!.gymId, isDeleted: false },
      { receiptUrl },
      { new: true }
    );
    if (!expense) throw new AppError('Expense not found', 404, 'EXPENSE_NOT_FOUND');
    return sendSuccess(res, expense, 'Expense receipt uploaded');
  })
);

router.delete(
  '/:id',
  requirePermission(PERMISSIONS.EXPENSES_DELETE),
  asyncHandler(async (req: Request, res: Response) => {
    const expense = await Expense.findOne({
      _id: req.params.id,
      gymId: req.auth!.gymId,
      isDeleted: false,
    });
    if (!expense) throw new AppError('Expense not found', 404, 'EXPENSE_NOT_FOUND');

    expense.isDeleted = true;
    expense.deletedAt = new Date();
    expense.deletedBy = req.auth!.userId as never;
    await expense.save();

    await recordRequestAudit(req, {
      action: 'expense.delete',
      module: 'expenses',
      entityType: 'Expense',
      entityId: expense._id.toString(),
      description: `Soft-deleted expense "${expense.title}" (${expense.amount})`,
    });

    return sendSuccess(res, null, 'Expense removed (audit trail preserved)');
  })
);

export default router;
