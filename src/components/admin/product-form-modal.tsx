import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { StatusBanner } from '@/components/ui/status-banner';
import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import { Category } from '@/types/category.types';
import {
  CreateProductRequest,
  Product,
  ProductImage,
  ProductVariantRequest,
} from '@/types/product.types';

interface KeyValueDraft {
  localId: string;
  key: string;
  value: string;
}

interface ImageDraft {
  localId: string;
  url: string;
  alt: string;
}

interface VariantDraft {
  localId: string;
  id?: number;
  sku: string;
  name: string;
  unit: string;
  price: string;
  compareAtPrice: string;
  currency: 'vnd' | 'usd';
  vatRate: string;
  imageUrl: string;
  isDefault: boolean;
  isActive: boolean;
  attributes: KeyValueDraft[];
}

interface ProductFormModalProps {
  visible: boolean;
  editingProduct: Product | null;
  categories: Category[];
  onClose: () => void;
  onSubmit: (payload: CreateProductRequest, editingId?: number) => Promise<void>;
}

const VAT_PRESETS = ['0', '5', '8', '10'];

function createLocalId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function createEmptyVariant(isDefault = false): VariantDraft {
  return {
    localId: createLocalId('var'),
    sku: '',
    name: '',
    unit: 'cái',
    price: '',
    compareAtPrice: '',
    currency: 'vnd',
    vatRate: '10',
    imageUrl: '',
    isDefault,
    isActive: true,
    attributes: [],
  };
}

function recordToDraftList(record?: Record<string, string | number | boolean> | null): KeyValueDraft[] {
  if (!record) return [];
  return Object.entries(record).map(([key, value]) => ({
    localId: createLocalId('kv'),
    key,
    value: String(value),
  }));
}

export function ProductFormModal({
  visible,
  editingProduct,
  categories,
  onClose,
  onSubmit,
}: ProductFormModalProps) {
  const { colors } = useTheme();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [brand, setBrand] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [images, setImages] = useState<ImageDraft[]>([]);
  const [specs, setSpecs] = useState<KeyValueDraft[]>([]);
  const [variants, setVariants] = useState<VariantDraft[]>([createEmptyVariant(true)]);
  const [isActive, setIsActive] = useState(true);

  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setSlug(editingProduct.slug ?? '');
      setBrand(editingProduct.brand ?? '');
      setShortDescription(editingProduct.shortDescription ?? '');
      setDescription(editingProduct.description ?? '');
      setCategoryId(editingProduct.categoryId ?? null);
      setThumbnailUrl(editingProduct.thumbnailUrl ?? '');
      setImages(
        (editingProduct.images ?? []).map((img) => ({
          localId: createLocalId('img'),
          url: img.url,
          alt: img.alt ?? '',
        })),
      );
      setSpecs(recordToDraftList(editingProduct.specs));
      setVariants(
        editingProduct.variants && editingProduct.variants.length > 0
          ? editingProduct.variants.map((v, idx) => ({
              localId: createLocalId('var'),
              id: v.id,
              sku: v.sku,
              name: v.name ?? '',
              unit: v.unit ?? 'cái',
              price: String(v.price ?? 0),
              compareAtPrice:
                v.compareAtPrice !== null && v.compareAtPrice !== undefined
                  ? String(v.compareAtPrice)
                  : '',
              currency: v.currency?.toLowerCase() === 'usd' ? 'usd' : 'vnd',
              vatRate: String(v.vatRate ?? 0),
              imageUrl: v.imageUrl ?? '',
              isDefault: v.isDefault ?? idx === 0,
              isActive: v.isActive ?? true,
              attributes: recordToDraftList(v.attributes),
            }))
          : [createEmptyVariant(true)],
      );
      setIsActive(editingProduct.isActive);
    } else {
      setName('');
      setSlug('');
      setBrand('');
      setShortDescription('');
      setDescription('');
      setCategoryId(null);
      setThumbnailUrl('');
      setImages([]);
      setSpecs([]);
      setVariants([createEmptyVariant(true)]);
      setIsActive(true);
    }
    setCategoryDropdownOpen(false);
    setCategorySearch('');
    setNameError(undefined);
    setApiError(null);
  }, [visible, editingProduct]);

  const filteredCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) => c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q),
    );
  }, [categories, categorySearch]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? null,
    [categories, categoryId],
  );

  const handleUpdateVariant = (localId: string, patch: Partial<VariantDraft>) => {
    setVariants((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, ...patch } : item)),
    );
  };

  const handleSetDefaultVariant = (localId: string) => {
    setVariants((prev) =>
      prev.map((item) => ({ ...item, isDefault: item.localId === localId })),
    );
  };

  const handleRemoveVariant = (localId: string) => {
    setVariants((prev) => {
      if (prev.length <= 1) return prev;
      const filtered = prev.filter((item) => item.localId !== localId);
      if (!filtered.some((item) => item.isDefault) && filtered.length > 0) {
        filtered[0] = { ...filtered[0], isDefault: true };
      }
      return filtered;
    });
  };

  const handleAddVariantAttr = (variantLocalId: string) => {
    setVariants((prev) =>
      prev.map((item) =>
        item.localId === variantLocalId
          ? {
              ...item,
              attributes: [
                ...item.attributes,
                { localId: createLocalId('attr'), key: '', value: '' },
              ],
            }
          : item,
      ),
    );
  };

  const handleUpdateVariantAttr = (
    variantLocalId: string,
    attrLocalId: string,
    patch: Partial<KeyValueDraft>,
  ) => {
    setVariants((prev) =>
      prev.map((item) =>
        item.localId === variantLocalId
          ? {
              ...item,
              attributes: item.attributes.map((attr) =>
                attr.localId === attrLocalId ? { ...attr, ...patch } : attr,
              ),
            }
          : item,
      ),
    );
  };

  const handleRemoveVariantAttr = (variantLocalId: string, attrLocalId: string) => {
    setVariants((prev) =>
      prev.map((item) =>
        item.localId === variantLocalId
          ? {
              ...item,
              attributes: item.attributes.filter((attr) => attr.localId !== attrLocalId),
            }
          : item,
      ),
    );
  };

  const handleSave = async () => {
    setApiError(null);
    if (!name.trim()) {
      setNameError('Vui lòng nhập tên sản phẩm.');
      return;
    }

    if (variants.length === 0) {
      setApiError('Sản phẩm phải có ít nhất một biến thể.');
      return;
    }

    const seenSkus = new Set<string>();
    const normalizedVariants: ProductVariantRequest[] = [];

    for (let i = 0; i < variants.length; i += 1) {
      const v = variants[i];
      const sku = v.sku.trim();
      if (!sku) {
        setApiError(`Biến thể #${i + 1}: Vui lòng nhập mã SKU.`);
        return;
      }
      if (seenSkus.has(sku.toLowerCase())) {
        setApiError(`Mã SKU "${sku}" bị trùng lặp trong cùng sản phẩm.`);
        return;
      }
      seenSkus.add(sku.toLowerCase());

      const priceNum = Number(v.price.trim());
      if (v.price.trim() === '' || !Number.isInteger(priceNum) || priceNum < 0) {
        setApiError(`Biến thể "${sku}": Giá bán phải là số nguyên không âm.`);
        return;
      }

      let compareAtPriceNum: number | undefined;
      if (v.compareAtPrice.trim() !== '') {
        compareAtPriceNum = Number(v.compareAtPrice.trim());
        if (!Number.isInteger(compareAtPriceNum) || compareAtPriceNum < 0) {
          setApiError(`Biến thể "${sku}": Giá gốc phải là số nguyên không âm.`);
          return;
        }
      }

      const vatNum = v.vatRate.trim() === '' ? 0 : Number(v.vatRate.trim());
      if (Number.isNaN(vatNum) || vatNum < 0 || vatNum > 100) {
        setApiError(`Biến thể "${sku}": Thuế VAT phải nằm trong khoảng 0 - 100%.`);
        return;
      }

      const attributes: Record<string, string> = {};
      for (const attr of v.attributes) {
        const k = attr.key.trim();
        const val = attr.value.trim();
        if (k && val) {
          attributes[k] = val;
        }
      }

      const variantPayload: ProductVariantRequest = {
        ...(v.id ? { id: v.id } : {}),
        sku,
        name: v.name.trim() || name.trim(),
        attributes,
        unit: v.unit.trim() || 'cái',
        price: priceNum,
        ...(compareAtPriceNum !== undefined ? { compareAtPrice: compareAtPriceNum } : {}),
        currency: v.currency,
        vatRate: vatNum,
        ...(v.imageUrl.trim() ? { imageUrl: v.imageUrl.trim() } : {}),
        isDefault: v.isDefault,
        isActive: v.isActive,
      };
      normalizedVariants.push(variantPayload);
    }

    const normalizedImages: ProductImage[] = images
      .filter((img) => img.url.trim().length > 0)
      .map((img, idx) => ({
        url: img.url.trim(),
        ...(img.alt.trim() ? { alt: img.alt.trim() } : {}),
        sortOrder: idx,
      }));

    const normalizedSpecs: Record<string, string> = {};
    for (const s of specs) {
      const k = s.key.trim();
      const val = s.value.trim();
      if (k && val) {
        normalizedSpecs[k] = val;
      }
    }

    const payload: CreateProductRequest = {
      name: name.trim(),
      categoryId,
      isActive,
      variants: normalizedVariants,
      images: normalizedImages,
      ...(Object.keys(normalizedSpecs).length > 0 ? { specs: normalizedSpecs } : {}),
    };

    if (slug.trim()) payload.slug = slug.trim();
    if (brand.trim()) payload.brand = brand.trim();
    if (shortDescription.trim()) payload.shortDescription = shortDescription.trim();
    if (description.trim()) payload.description = description.trim();
    if (thumbnailUrl.trim()) payload.thumbnailUrl = thumbnailUrl.trim();

    setSubmitting(true);
    try {
      await onSubmit(payload, editingProduct?.id);
      onClose();
    } catch (error) {
      setApiError(extractApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.dialog,
            Shadows.md,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <View style={[styles.dialogHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.dialogTitle, { color: colors.text }]}>
              {editingProduct ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}
            </Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled">
            {apiError ? <StatusBanner tone="error" message={apiError} /> : null}

            {/* Basic Information */}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Thông tin cơ bản</Text>

            <AppInput
              label="Tên sản phẩm *"
              placeholder="Nhập tên sản phẩm"
              value={name}
              onChangeText={(text) => {
                setName(text);
                if (nameError) setNameError(undefined);
              }}
              autoCapitalize="sentences"
              error={nameError}
            />

            <View style={styles.rowTwo}>
              <View style={styles.flexItem}>
                <AppInput
                  label="Slug (đường dẫn)"
                  placeholder="Nhập slug đường dẫn"
                  helperText="Để trống để tự tạo từ tên."
                  value={slug}
                  onChangeText={setSlug}
                />
              </View>
              <View style={styles.flexItem}>
                <AppInput
                  label="Thương hiệu"
                  placeholder="Nhập tên thương hiệu"
                  value={brand}
                  onChangeText={setBrand}
                  autoCapitalize="words"
                />
              </View>
            </View>

            {/* Category Dropdown */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.text }]}>Danh mục</Text>
              <Pressable
                onPress={() => setCategoryDropdownOpen((prev) => !prev)}
                style={[
                  styles.dropdownTrigger,
                  {
                    backgroundColor: colors.background,
                    borderColor: categoryDropdownOpen ? colors.borderFocused : colors.border,
                  },
                ]}>
                <View style={styles.dropdownTriggerContent}>
                  <Ionicons
                    name="folder-outline"
                    size={18}
                    color={selectedCategory ? colors.primary : colors.textSecondary}
                  />
                  <Text style={[styles.dropdownTriggerText, { color: colors.text }]} numberOfLines={1}>
                    {selectedCategory ? selectedCategory.name : 'Chưa phân loại'}
                  </Text>
                </View>
                <Ionicons
                  name={categoryDropdownOpen ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.textSecondary}
                />
              </Pressable>

              {categoryDropdownOpen ? (
                <View
                  style={[
                    styles.dropdownMenu,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}>
                  <View
                    style={[
                      styles.dropdownSearchBox,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}>
                    <Ionicons name="search-outline" size={16} color={colors.textMuted} />
                    <TextInput
                      value={categorySearch}
                      onChangeText={setCategorySearch}
                      placeholder="Tìm danh mục..."
                      placeholderTextColor={colors.textMuted}
                      style={[styles.dropdownSearchInput, { color: colors.text }]}
                    />
                    {categorySearch ? (
                      <Pressable onPress={() => setCategorySearch('')} hitSlop={6}>
                        <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                      </Pressable>
                    ) : null}
                  </View>

                  <ScrollView
                    style={styles.dropdownList}
                    nestedScrollEnabled
                    keyboardShouldPersistTaps="handled">
                    <Pressable
                      onPress={() => {
                        setCategoryId(null);
                        setCategoryDropdownOpen(false);
                      }}
                      style={[
                        styles.dropdownOption,
                        categoryId === null && { backgroundColor: colors.primarySoft },
                      ]}>
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          {
                            color: categoryId === null ? colors.primary : colors.text,
                            fontWeight: categoryId === null ? '600' : '400',
                          },
                        ]}>
                        Chưa phân loại
                      </Text>
                      {categoryId === null ? (
                        <Ionicons name="checkmark" size={16} color={colors.primary} />
                      ) : null}
                    </Pressable>

                    {filteredCategories.map((cat) => {
                      const selected = categoryId === cat.id;
                      return (
                        <Pressable
                          key={cat.id}
                          onPress={() => {
                            setCategoryId(cat.id);
                            setCategoryDropdownOpen(false);
                          }}
                          style={[
                            styles.dropdownOption,
                            selected && { backgroundColor: colors.primarySoft },
                          ]}>
                          <View style={styles.dropdownOptionInfo}>
                            <Text
                              style={[
                                styles.dropdownOptionText,
                                {
                                  color: selected ? colors.primary : colors.text,
                                  fontWeight: selected ? '600' : '400',
                                },
                              ]}>
                              {cat.name}
                            </Text>
                            {cat.parent ? (
                              <Text style={[styles.dropdownOptionMeta, { color: colors.textMuted }]}>
                                Thuộc: {cat.parent.name}
                              </Text>
                            ) : null}
                          </View>
                          {selected ? (
                            <Ionicons name="checkmark" size={16} color={colors.primary} />
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}
            </View>

            <AppInput
              label="Mô tả ngắn"
              placeholder="Nhập mô tả ngắn về sản phẩm"
              value={shortDescription}
              onChangeText={setShortDescription}
              autoCapitalize="sentences"
            />

            <AppInput
              label="Mô tả chi tiết"
              placeholder="Nhập mô tả chi tiết sản phẩm"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
              autoCapitalize="sentences"
              style={styles.multilineInput}
            />

            {/* Images */}
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Hình ảnh</Text>
              <Pressable
                onPress={() =>
                  setImages((prev) => [
                    ...prev,
                    { localId: createLocalId('img'), url: '', alt: '' },
                  ])
                }
                style={[styles.inlineAddBtn, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="add" size={16} color={colors.primary} />
                <Text style={[styles.inlineAddText, { color: colors.primary }]}>Thêm ảnh phụ</Text>
              </Pressable>
            </View>

            <AppInput
              label="URL ảnh đại diện"
              placeholder="Nhập URL ảnh đại diện"
              value={thumbnailUrl}
              onChangeText={setThumbnailUrl}
              keyboardType="url"
            />

            {images.map((img, idx) => (
              <View
                key={img.localId}
                style={[
                  styles.subCard,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}>
                <View style={styles.subCardHeader}>
                  <Text style={[styles.subCardTitle, { color: colors.textSecondary }]}>
                    Ảnh phụ #{idx + 1}
                  </Text>
                  <Pressable
                    onPress={() =>
                      setImages((prev) => prev.filter((item) => item.localId !== img.localId))
                    }
                    hitSlop={6}>
                    <Ionicons name="trash-outline" size={16} color={colors.error} />
                  </Pressable>
                </View>
                <AppInput
                  label="URL hình ảnh"
                  placeholder="Nhập URL hình ảnh"
                  value={img.url}
                  onChangeText={(text) =>
                    setImages((prev) =>
                      prev.map((item) =>
                        item.localId === img.localId ? { ...item, url: text } : item,
                      ),
                    )
                  }
                  keyboardType="url"
                />
                <AppInput
                  label="Chú thích ảnh (alt)"
                  placeholder="Nhập mô tả ảnh"
                  value={img.alt}
                  onChangeText={(text) =>
                    setImages((prev) =>
                      prev.map((item) =>
                        item.localId === img.localId ? { ...item, alt: text } : item,
                      ),
                    )
                  }
                  autoCapitalize="sentences"
                />
              </View>
            ))}

            {/* Specs */}
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Thông số kỹ thuật
              </Text>
              <Pressable
                onPress={() =>
                  setSpecs((prev) => [
                    ...prev,
                    { localId: createLocalId('spec'), key: '', value: '' },
                  ])
                }
                style={[styles.inlineAddBtn, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="add" size={16} color={colors.primary} />
                <Text style={[styles.inlineAddText, { color: colors.primary }]}>Thêm thông số</Text>
              </Pressable>
            </View>

            {specs.length === 0 ? (
              <Text style={[styles.emptyHint, { color: colors.textMuted }]}>
                Chưa có thông số nào. Nhấn &quot;+ Thêm thông số&quot; nếu cần bổ sung.
              </Text>
            ) : (
              specs.map((spec) => (
                <View key={spec.localId} style={styles.kvRow}>
                  <TextInput
                    value={spec.key}
                    onChangeText={(text) =>
                      setSpecs((prev) =>
                        prev.map((item) =>
                          item.localId === spec.localId ? { ...item, key: text } : item,
                        ),
                      )
                    }
                    placeholder="Tên thông số"
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.kvInput,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                  />
                  <TextInput
                    value={spec.value}
                    onChangeText={(text) =>
                      setSpecs((prev) =>
                        prev.map((item) =>
                          item.localId === spec.localId ? { ...item, value: text } : item,
                        ),
                      )
                    }
                    placeholder="Giá trị"
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.kvInput,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                  />
                  <Pressable
                    onPress={() =>
                      setSpecs((prev) => prev.filter((item) => item.localId !== spec.localId))
                    }
                    hitSlop={6}
                    style={styles.kvRemoveBtn}>
                    <Ionicons name="close-circle" size={20} color={colors.error} />
                  </Pressable>
                </View>
              ))
            )}

            {/* Variants */}
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Biến thể & Giá bán (SKU) *
              </Text>
              <Pressable
                onPress={() => setVariants((prev) => [...prev, createEmptyVariant(false)])}
                style={[styles.inlineAddBtn, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="add" size={16} color={colors.primary} />
                <Text style={[styles.inlineAddText, { color: colors.primary }]}>
                  Thêm biến thể
                </Text>
              </Pressable>
            </View>

            {variants.map((variant, idx) => (
              <View
                key={variant.localId}
                style={[
                  styles.variantCard,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: variant.isDefault ? colors.primary : colors.border,
                  },
                ]}>
                <View style={styles.subCardHeader}>
                  <Pressable
                    onPress={() => handleSetDefaultVariant(variant.localId)}
                    style={styles.defaultToggle}>
                    <Ionicons
                      name={variant.isDefault ? 'radio-button-on' : 'radio-button-off'}
                      size={18}
                      color={variant.isDefault ? colors.primary : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.subCardTitle,
                        { color: variant.isDefault ? colors.primary : colors.text },
                      ]}>
                      Biến thể #{idx + 1} {variant.isDefault ? '(Mặc định)' : ''}
                    </Text>
                  </Pressable>

                  {variants.length > 1 ? (
                    <Pressable onPress={() => handleRemoveVariant(variant.localId)} hitSlop={6}>
                      <Ionicons name="trash-outline" size={18} color={colors.error} />
                    </Pressable>
                  ) : null}
                </View>

                <View style={styles.rowTwo}>
                  <View style={styles.flexItem}>
                    <AppInput
                      label="Mã SKU *"
                      placeholder="Nhập mã SKU"
                      value={variant.sku}
                      onChangeText={(text) =>
                        handleUpdateVariant(variant.localId, { sku: text })
                      }
                      autoCapitalize="characters"
                    />
                  </View>
                  <View style={styles.flexItem}>
                    <AppInput
                      label="Tên biến thể"
                      placeholder="Nhập tên biến thể"
                      value={variant.name}
                      onChangeText={(text) =>
                        handleUpdateVariant(variant.localId, { name: text })
                      }
                      autoCapitalize="sentences"
                    />
                  </View>
                </View>

                <View style={styles.rowTwo}>
                  <View style={styles.flexItem}>
                    <AppInput
                      label="Giá bán *"
                      placeholder="Nhập giá bán"
                      value={variant.price}
                      onChangeText={(text) =>
                        handleUpdateVariant(variant.localId, { price: text.replace(/[^0-9]/g, '') })
                      }
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={styles.flexItem}>
                    <AppInput
                      label="Giá gốc (nếu giảm giá)"
                      placeholder="Nhập giá gốc"
                      value={variant.compareAtPrice}
                      onChangeText={(text) =>
                        handleUpdateVariant(variant.localId, {
                          compareAtPrice: text.replace(/[^0-9]/g, ''),
                        })
                      }
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                <View style={styles.rowTwo}>
                  <View style={styles.flexItem}>
                    <AppInput
                      label="Đơn vị tính"
                      placeholder="Nhập đơn vị tính"
                      value={variant.unit}
                      onChangeText={(text) =>
                        handleUpdateVariant(variant.localId, { unit: text })
                      }
                    />
                  </View>
                  <View style={styles.flexItem}>
                    <AppInput
                      label="Thuế VAT (%)"
                      placeholder="Nhập % VAT"
                      value={variant.vatRate}
                      onChangeText={(text) =>
                        handleUpdateVariant(variant.localId, {
                          vatRate: text.replace(/[^0-9.]/g, ''),
                        })
                      }
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                {/* Currency & VAT Quick Presets */}
                <View style={styles.variantPillsRow}>
                  <View style={styles.pillGroup}>
                    <Text style={[styles.miniLabel, { color: colors.textSecondary }]}>
                      Tiền tệ:
                    </Text>
                    {(['vnd', 'usd'] as const).map((cur) => {
                      const active = variant.currency === cur;
                      return (
                        <Pressable
                          key={cur}
                          onPress={() => handleUpdateVariant(variant.localId, { currency: cur })}
                          style={[
                            styles.miniChip,
                            {
                              backgroundColor: active ? colors.primarySoft : colors.surface,
                              borderColor: active ? colors.primary : colors.border,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.miniChipText,
                              { color: active ? colors.primary : colors.textSecondary },
                            ]}>
                            {cur.toUpperCase()}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View style={styles.pillGroup}>
                    <Text style={[styles.miniLabel, { color: colors.textSecondary }]}>VAT:</Text>
                    {VAT_PRESETS.map((preset) => {
                      const active = variant.vatRate === preset;
                      return (
                        <Pressable
                          key={preset}
                          onPress={() =>
                            handleUpdateVariant(variant.localId, { vatRate: preset })
                          }
                          style={[
                            styles.miniChip,
                            {
                              backgroundColor: active ? colors.primarySoft : colors.surface,
                              borderColor: active ? colors.primary : colors.border,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.miniChipText,
                              { color: active ? colors.primary : colors.textSecondary },
                            ]}>
                            {preset}%
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <AppInput
                  label="URL ảnh biến thể"
                  placeholder="Nhập URL ảnh riêng cho biến thể"
                  value={variant.imageUrl}
                  onChangeText={(text) =>
                    handleUpdateVariant(variant.localId, { imageUrl: text })
                  }
                  keyboardType="url"
                />

                {/* Variant Attributes */}
                <View style={styles.attrSection}>
                  <View style={styles.sectionHeaderRow}>
                    <Text style={[styles.miniLabel, { color: colors.text }]}>
                      Thuộc tính phân loại
                    </Text>
                    <Pressable
                      onPress={() => handleAddVariantAttr(variant.localId)}
                      style={[styles.inlineAddBtn, { backgroundColor: colors.surface }]}>
                      <Ionicons name="add" size={14} color={colors.primary} />
                      <Text style={[styles.inlineAddText, { color: colors.primary }]}>
                        Thêm thuộc tính
                      </Text>
                    </Pressable>
                  </View>

                  {variant.attributes.map((attr) => (
                    <View key={attr.localId} style={styles.kvRow}>
                      <TextInput
                        value={attr.key}
                        onChangeText={(text) =>
                          handleUpdateVariantAttr(variant.localId, attr.localId, { key: text })
                        }
                        placeholder="Tên thuộc tính"
                        placeholderTextColor={colors.textMuted}
                        style={[
                          styles.kvInput,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                            color: colors.text,
                          },
                        ]}
                      />
                      <TextInput
                        value={attr.value}
                        onChangeText={(text) =>
                          handleUpdateVariantAttr(variant.localId, attr.localId, { value: text })
                        }
                        placeholder="Giá trị"
                        placeholderTextColor={colors.textMuted}
                        style={[
                          styles.kvInput,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                            color: colors.text,
                          },
                        ]}
                      />
                      <Pressable
                        onPress={() =>
                          handleRemoveVariantAttr(variant.localId, attr.localId)
                        }
                        hitSlop={6}
                        style={styles.kvRemoveBtn}>
                        <Ionicons name="close-circle" size={20} color={colors.error} />
                      </Pressable>
                    </View>
                  ))}
                </View>

                <View
                  style={[
                    styles.switchRow,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <Text style={[styles.miniLabel, { color: colors.text }]}>
                    Đang kinh doanh biến thể này
                  </Text>
                  <Switch
                    value={variant.isActive}
                    onValueChange={(val) =>
                      handleUpdateVariant(variant.localId, { isActive: val })
                    }
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor={colors.primaryText}
                  />
                </View>
              </View>
            ))}

            {/* Product Active Switch */}
            <View
              style={[
                styles.switchRow,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}>
              <View style={styles.switchTextWrap}>
                <Text style={[styles.switchTitle, { color: colors.text }]}>
                  Trạng thái hoạt động
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  Bật để hiển thị sản phẩm trên hệ thống
                </Text>
              </View>
              <Switch
                value={isActive}
                onValueChange={setIsActive}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.primaryText}
              />
            </View>
          </ScrollView>

          <View style={[styles.dialogFooter, { borderTopColor: colors.border }]}>
            <AppButton title="Hủy" variant="secondary" onPress={onClose} />
            <AppButton
              title={editingProduct ? 'Lưu thay đổi' : 'Tạo sản phẩm'}
              onPress={handleSave}
              loading={submitting}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 720,
    maxHeight: '92%',
    borderWidth: 1,
    borderRadius: Radii.xl,
    overflow: 'hidden',
  },
  dialogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    borderBottomWidth: 1,
  },
  dialogTitle: {
    ...Typography.h2,
  },
  formScroll: {
    flexGrow: 0,
  },
  formContent: {
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  sectionTitle: {
    ...Typography.h3,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  divider: {
    height: 1,
    marginVertical: Spacing.xs,
  },
  rowTwo: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  flexItem: {
    flex: 1,
    minWidth: 220,
  },
  multilineInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  fieldGroup: {
    gap: Spacing.xs + 2,
  },
  fieldLabel: {
    ...Typography.label,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    minHeight: 46,
    gap: Spacing.sm,
  },
  dropdownTriggerContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  dropdownTriggerText: {
    ...Typography.body,
    flex: 1,
  },
  dropdownMenu: {
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.sm,
    gap: Spacing.sm,
  },
  dropdownSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.sm + 2,
    minHeight: 38,
    gap: Spacing.xs + 2,
  },
  dropdownSearchInput: {
    flex: 1,
    ...Typography.body,
    paddingVertical: Spacing.xs,
    outlineStyle: 'none' as unknown as undefined,
  },
  dropdownList: {
    maxHeight: 190,
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.sm,
    gap: Spacing.sm,
  },
  dropdownOptionInfo: {
    flex: 1,
    gap: 2,
  },
  dropdownOptionText: {
    ...Typography.body,
  },
  dropdownOptionMeta: {
    ...Typography.caption,
  },
  inlineAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radii.full,
  },
  inlineAddText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  emptyHint: {
    ...Typography.caption,
  },
  subCard: {
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  variantCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  subCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  subCardTitle: {
    ...Typography.label,
  },
  defaultToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  variantPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  pillGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  miniLabel: {
    ...Typography.caption,
    fontWeight: '600',
  },
  miniChip: {
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
  },
  miniChipText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  attrSection: {
    gap: Spacing.sm,
  },
  kvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  kvInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.sm + 2,
    minHeight: 40,
    ...Typography.body,
    outlineStyle: 'none' as unknown as undefined,
  },
  kvRemoveBtn: {
    padding: 2,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  switchTextWrap: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    ...Typography.bodyMedium,
  },
  switchDesc: {
    ...Typography.caption,
  },
  dialogFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    borderTopWidth: 1,
  },
});
