import { NextFunction, Request, Response } from 'express';
import { ZodTypeAny } from 'zod';

export function validate(schema: ZodTypeAny, target: 'body' | 'query' | 'params' = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.parse(req[target]);
    req[target] = parsed;
    next();
  };
}
