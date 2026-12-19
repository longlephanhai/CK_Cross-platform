import { Product, ProductVariant } from '@/types/product.types';

export function formatMoney(amount: number, currency = 'vnd'): string {
  if (currency.toLowerCase() === 'usd') {
    return `$${(amount / 100).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `${amount.toLocaleString('vi-VN')} ₫`;
}

export function getDefaultVariant(variants: ProductVariant[]): ProductVariant | null {
  if (!variants || variants.length === 0) return null;
  return (
    variants.find((v) => v.isDefault && v.isActive) ??
    variants.find((v) => v.isDefault) ??
    variants.find((v) => v.isActive) ??
    variants[0]
  );
}

export function getProductThumbnail(
  product: Pick<Product, 'thumbnailUrl' | 'images'>,
  variant?: ProductVariant | null,
): string | null {
  return product.thumbnailUrl || product.images?.[0]?.url || variant?.imageUrl || null;
}

export function getDiscountPercent(variant?: ProductVariant | null): number {
  if (!variant?.compareAtPrice || variant.compareAtPrice <= variant.price) {
    return 0;
  }
  return Math.round(
    ((variant.compareAtPrice - variant.price) / variant.compareAtPrice) * 100,
  );
}
