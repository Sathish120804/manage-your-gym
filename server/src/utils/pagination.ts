import { Request } from 'express';

export interface ParsedPagination {
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  sortOrder: 1 | -1;
  search: string;
}

export function parsePagination(
  req: Request,
  defaultSortBy = 'createdAt',
  defaultLimit = 20
): ParsedPagination {
  const rawPage = Number(req.query.page) || 1;
  const rawLimit = Number(req.query.limit) || defaultLimit;
  const page = Math.max(1, rawPage);
  const limit = Math.min(100, Math.max(1, rawLimit));
  const skip = (page - 1) * limit;
  const sortBy = typeof req.query.sortBy === 'string' && req.query.sortBy.trim()
    ? req.query.sortBy.trim()
    : defaultSortBy;
  const sortOrder: 1 | -1 = req.query.sortOrder === 'asc' ? 1 : -1;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  return { page, limit, skip, sortBy, sortOrder, search };
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
