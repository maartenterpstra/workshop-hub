/** Nested one-to-one relations come back as an object (or null); one-to-many as an array. Always get an array. */
export const toList = <T,>(v: T | T[] | null | undefined): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);
