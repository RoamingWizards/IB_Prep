/** The items on one page of a list. */
export function pageOf<T>(list: readonly T[], page: number, pageSize: number): T[] {
  return list.slice(page * pageSize, (page + 1) * pageSize)
}
