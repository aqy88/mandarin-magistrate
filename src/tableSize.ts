export const tableSizes = [3, 4, 5, 6] as const
export type TableSize = (typeof tableSizes)[number]

export function isTableSize(value: unknown): value is TableSize {
  return tableSizes.some(size => size === value)
}
