/**
 * Parse link Shopee menjadi shopId + itemId.
 * Format yang dikenal:
 *   https://shopee.co.id/<nama>-i.<shopId>.<itemId>
 *   https://shopee.co.id/product/<shopId>/<itemId>
 *   https://shopee.co.id/...? (varian dengan query)
 * Link pendek (shope.ee) TIDAK bisa di-parse tanpa membuka tautannya —
 * fungsi ini mengembalikan null dan UI meminta tempel link panjangnya.
 */
export function parseShopeeUrl(raw: string): { shopId: string; itemId: string } | null {
  const url = (raw || "").trim();
  if (!url) return null;
  const m1 = url.match(/-i\.(\d+)\.(\d+)/);
  if (m1) return { shopId: m1[1], itemId: m1[2] };
  const m2 = url.match(/\/product\/(\d+)\/(\d+)/);
  if (m2) return { shopId: m2[1], itemId: m2[2] };
  return null;
}

export function shopeeProductUrl(shopId: string, itemId: string): string {
  if (!shopId || !itemId) return "";
  return `https://shopee.co.id/product/${shopId}/${itemId}`;
}
