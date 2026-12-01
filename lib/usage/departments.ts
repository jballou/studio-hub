/** The departments people choose from. Used for the onboarding step, Account, and the grouping on Analytics > DAM usage. */
export const DEPARTMENTS = [
  "Security",
  "Engineering",
  "People",
  "Marketing / Comms",
  "Sales",
  "Customer Success",
  "Finance / Accounting",
  "Data",
  "Product",
  "Executive",
] as const;

export const isDepartment = (v: string): boolean => (DEPARTMENTS as readonly string[]).includes(v);
