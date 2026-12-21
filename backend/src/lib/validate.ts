import { z } from "zod";
import { AppError } from "./errors";

/** Parses input with a Zod schema and throws a consistent 400 error. */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Please check the highlighted fields and try again.",
      z.flattenError(result.error),
    );
  }
  return result.data;
}

export function parseId(value: string, label = "identifier"): string {
  const result = z.uuid().safeParse(value);
  if (!result.success) {
    throw new AppError(400, "VALIDATION_ERROR", `Invalid ${label}.`, {
      fieldErrors: { id: [`Invalid ${label}.`] },
      formErrors: [],
    });
  }
  return result.data;
}
