import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

export function notFound(req, res, next) {
  next(AppError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

function zodDetails(err) {
  return err.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
}

/** Maps any thrown error to a consistent `{ error: { message, details? } }` body. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let status = 500;
  let message = 'Something went wrong';
  let details;

  if (err instanceof AppError) {
    ({ statusCode: status, message, details } = err);
  } else if (err instanceof ZodError) {
    status = 400;
    message = 'Invalid input';
    details = zodDetails(err);
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    message = 'Invalid input';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    message = `Invalid ${err.path}`;
  } else if (err?.code === 11000) {
    status = 409;
    message = 'That already exists';
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON body';
  } else if (err?.type === 'entity.too.large') {
    status = 413;
    message = 'Request body too large';
  }

  if (status === 500 && !env.isTest) console.error(err);

  const body = { error: { message } };
  if (details) body.error.details = details;
  if (status === 500 && !env.isProd) body.error.debug = err?.message;

  res.status(status).json(body);
}
