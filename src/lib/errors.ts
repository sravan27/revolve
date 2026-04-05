export class RevolveError extends Error {
  readonly code: string;

  constructor(message: string, code = "REVOLVE_ERROR") {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

export class MissingConfigError extends RevolveError {
  constructor(message: string) {
    super(message, "MISSING_CONFIG");
  }
}

export class ExternalServiceError extends RevolveError {
  constructor(service: string, message: string) {
    super(message, `EXTERNAL_SERVICE_${service.toUpperCase()}`);
  }
}

export class NotFoundError extends RevolveError {
  constructor(message: string) {
    super(message, "NOT_FOUND");
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
