import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError, ValidationError } from "../utils/errors";
import { logger } from "../utils/logger";

export function httpErrorBoundary(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const traceId = req.traceId;
  if (err instanceof ZodError) {
    res.status(422).json({
      ok: false,
      issue: {
        code: "VALIDATION_ERROR",
        message: "Validation failed",
        details: err.flatten(),
        traceId,
      },
    });
    return;
  }

  if (err instanceof ValidationError) {
    res.status(err.statusCode).json({
      ok: false,
      issue: {
        code: err.code,
        message: err.message,
        details: err.details,
        traceId,
      },
    });
    return;
  }

  if (err instanceof AppError) {
    const level = err.statusCode >= 500 ? "error" : "warn";
    logger[level]({ err, path: req.path, method: req.method }, "HTTP error");
    res.status(err.statusCode).json({
      ok: false,
      issue: { code: err.code ?? "ERROR", message: err.message, traceId },
    });
    return;
  }

  const pgErr = err as { code?: string; detail?: string };
  if (pgErr.code === "23505") {
    res.status(409).json({
      ok: false,
      issue: {
        code: "CONFLICT",
        message: "Resource already exists",
        detail: pgErr.detail,
        traceId,
      },
    });
    return;
  }

  logger.error({ err, path: req.path, method: req.method }, "Unhandled error");
  res.status(500).json({
    ok: false,
    issue: { code: "INTERNAL_ERROR", message: "An unexpected error occurred", traceId },
  });
}
