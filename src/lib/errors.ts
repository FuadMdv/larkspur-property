/** A refusal the person should read. Anything else that goes wrong stays a plain 500. */
export class DeskError extends Error {
  constructor(readonly status: 400 | 401 | 403 | 404 | 409, message: string) {
    super(message);
  }
}
