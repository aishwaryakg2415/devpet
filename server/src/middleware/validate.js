/**
 * Validates and replaces `req.body` / `req.params` with the parsed (trimmed,
 * coerced) values from a zod schema. A ZodError goes to the error handler.
 */
export function validate({ body, params } = {}) {
  return (req, res, next) => {
    if (body) req.body = body.parse(req.body ?? {});
    if (params) req.params = params.parse(req.params);
    next();
  };
}
