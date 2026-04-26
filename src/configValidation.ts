export function readEnumValue<const T extends readonly string[]>(
  value: string | undefined,
  allowedValues: T,
  fallback: T[number]
): T[number] {
  return allowedValues.includes(value ?? "") ? (value as T[number]) : fallback;
}

export function readNonNegativeNumberValue(value: number | undefined, fallback: number): number {
  return value !== undefined && Number.isFinite(value) && value >= 0 ? value : fallback;
}

export function readMinimumNumberValue(value: number | undefined, fallback: number, minimum: number): number {
  return value !== undefined && Number.isFinite(value) && value >= minimum ? value : fallback;
}
