export class ServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ServiceError";
  }
}

export function isUniqueConstraintError(err: unknown): boolean {
  if (!err || typeof err !== "object") {
    return false;
  }
  const record = err as { code?: string; message?: string; cause?: unknown };
  if (
    record.code === "SQLITE_CONSTRAINT_UNIQUE" ||
    record.message?.includes("UNIQUE constraint failed")
  ) {
    return true;
  }
  if (record.cause) {
    return isUniqueConstraintError(record.cause);
  }
  return false;
}
