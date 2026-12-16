// Dates in British English with three-letter months throughout ("Sep", like "Oct"; Intl's en-GB writes "Sept").

/** An en-GB date formatter whose short month names are all three letters. */
export function gbDate(options: Intl.DateTimeFormatOptions): { format: (date: Date | number) => string } {
  const fmt = new Intl.DateTimeFormat("en-GB", options)
  return { format: (date) => fmt.format(date).replace(/\bSept\b/g, "Sep") }
}
