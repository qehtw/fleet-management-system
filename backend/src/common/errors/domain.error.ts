/**
 * Базова доменна помилка. Доменний шар не залежить від HTTP —
 * перетворенням у відповідь займається DomainExceptionFilter.
 */
export class DomainError extends Error {
  constructor(
    message: string,
    readonly code: string = 'DOMAIN_ERROR',
    readonly httpStatus: number = 409,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class InvalidStateTransitionError extends DomainError {
  constructor(message: string) {
    super(message, 'INVALID_STATE_TRANSITION', 409);
  }
}
