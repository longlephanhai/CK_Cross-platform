import { Category } from '@/types/category.types';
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

export function getDescendantCategoryIds(
  rootId: number,
  categories: Category[],
): number[] {
  const result = new Set<number>([rootId]);
  const queue: number[] = [rootId];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    for (const cat of categories) {
      if (cat.parentId === currentId && !result.has(cat.id)) {
        result.add(cat.id);
        queue.push(cat.id);
      }
      if (cat.id === currentId && Array.isArray(cat.children)) {
        for (const child of cat.children) {
          if (!result.has(child.id)) {
            result.add(child.id);
            queue.push(child.id);
          }
        }
      }
    }
  }

  return Array.from(result);
}
