import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { Shadows } from '@/constants/theme';
import { useToast } from '@/contexts/toast-context';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import { reviewApi } from '@/services/api/review.api';
import { Order, OrderItem } from '@/types/order.types';
import { ProductReview } from '@/types/review.types';
import { reviewOrderModalStyles as styles } from './review-order-modal.styles';

const RATING_LABELS: Record<number, string> = {
  1: 'Rất tệ',
  2: 'Không hài lòng',
  3: 'Bình thường',
  4: 'Hài lòng',
  5: 'Tuyệt vời',
};

interface ReviewOrderModalProps {
  order: Order | null;
  onClose: () => void;
  onSubmitted?: () => void;
}

export function ReviewOrderModal({ order, onClose, onSubmitted }: ReviewOrderModalProps) {
  const { colors } = useTheme();
  const { showToast } = useToast();

  const [existingReviews, setExistingReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(false);
  const [submittingProductId, setSubmittingProductId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ratingsByProduct, setRatingsByProduct] = useState<Record<number, number>>({});
  const [commentsByProduct, setCommentsByProduct] = useState<Record<number, string>>({});

  // Deduplicate order items by productId (one verified review per product per order)
  const reviewableItems = useMemo<OrderItem[]>(() => {
    if (!order?.items?.length) return [];
    const seen = new Set<number>();
    const list: OrderItem[] = [];
    for (const item of order.items) {
      if (item.productId && !seen.has(item.productId)) {
        seen.add(item.productId);
        list.push(item);
      }
    }
    return list;
  }, [order]);

  const loadExistingReviews = useCallback(async () => {
    if (!order) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const reviews = await reviewApi.getByMyOrder(order.id);
      setExistingReviews(reviews);
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [order]);

  useEffect(() => {
    if (order) {
      setRatingsByProduct({});
      setCommentsByProduct({});
      void loadExistingReviews();
    }
  }, [order, loadExistingReviews]);

  const reviewByProductId = useMemo(() => {
    const map = new Map<number, ProductReview>();
    for (const r of existingReviews) {
      map.set(r.productId, r);
    }
    return map;
  }, [existingReviews]);

  const handleSubmitProduct = async (productId: number) => {
    if (!order) return;
    const rating = ratingsByProduct[productId] ?? 5;
    const comment = commentsByProduct[productId]?.trim() || undefined;

    setSubmittingProductId(productId);
    setErrorMsg(null);
    try {
      const created = await reviewApi.create({
        orderId: order.id,
        productId,
        rating,
        comment,
      });
      setExistingReviews((prev) => [created, ...prev]);
      showToast('Cảm ơn bạn đã gửi đánh giá sản phẩm!', 'success');
      onSubmitted?.();
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      setSubmittingProductId(null);
    }
  };

  return (
    <Modal visible={Boolean(order)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View
          style={[
            styles.modalCard,
            Shadows.md,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <View style={styles.headerTextWrap}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Đánh giá sản phẩm</Text>
              <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                Đơn hàng {order?.orderNumber}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}>
              <Ionicons name="close" size={20} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}>
            {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}

            {loading ? (
              <ActivityIndicator size="large" color={colors.primary} />
            ) : reviewableItems.length === 0 ? (
              <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                Không có sản phẩm hợp lệ để đánh giá trong đơn này.
              </Text>
            ) : (
              reviewableItems.map((item) => {
                const productId = item.productId as number;
                const submitted = reviewByProductId.get(productId);
                const selectedRating = ratingsByProduct[productId] ?? 5;
                const commentValue = commentsByProduct[productId] ?? '';

                return (
                  <View
                    key={productId}
                    style={[
                      styles.itemCard,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}>
                    <View style={styles.itemHeader}>
                      {item.imageUrl ? (
                        <Image
                          source={{ uri: item.imageUrl }}
                          style={[
                            styles.thumb,
                            { backgroundColor: colors.surface, borderColor: colors.border },
                          ]}
                          contentFit="cover"
                        />
                      ) : (
                        <View
                          style={[
                            styles.thumbFallback,
                            { backgroundColor: colors.surface, borderColor: colors.border },
                          ]}>
                          <Ionicons name="cube-outline" size={18} color={colors.textMuted} />
                        </View>
                      )}

                      <View style={styles.itemTitleWrap}>
                        <Text style={[styles.itemName, { color: colors.text }]}>
                          {item.productName}
                        </Text>
                        <Text style={[styles.itemVariant, { color: colors.textSecondary }]}>
                          Phân loại: {item.variantName}
                        </Text>
                      </View>
                    </View>

                    {submitted ? (
                      <View
                        style={[styles.reviewedBox, { backgroundColor: colors.successSoft }]}>
                        <View style={styles.reviewedTopRow}>
                          <Text style={[styles.reviewedLabel, { color: colors.success }]}>
                            Đã đánh giá
                          </Text>
                          <View style={styles.reviewedStars}>
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Ionicons
                                key={star}
                                name={submitted.rating >= star ? 'star' : 'star-outline'}
                                size={14}
                                color="#F59E0B"
                              />
                            ))}
                          </View>
                        </View>
                        {submitted.comment ? (
                          <Text style={[styles.reviewedComment, { color: colors.text }]}>
                            {submitted.comment}
                          </Text>
                        ) : null}
                      </View>
                    ) : (
                      <>
                        <View style={styles.starsInputRow}>
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Pressable
                              key={star}
                              hitSlop={6}
                              onPress={() =>
                                setRatingsByProduct((prev) => ({ ...prev, [productId]: star }))
                              }>
                              <Ionicons
                                name={selectedRating >= star ? 'star' : 'star-outline'}
                                size={26}
                                color="#F59E0B"
                              />
                            </Pressable>
                          ))}
                          <Text style={[styles.ratingHint, { color: colors.text }]}>
                            {RATING_LABELS[selectedRating]}
                          </Text>
                        </View>

                        <TextInput
                          value={commentValue}
                          onChangeText={(text) =>
                            setCommentsByProduct((prev) => ({ ...prev, [productId]: text }))
                          }
                          placeholder="Chia sẻ trải nghiệm của bạn về sản phẩm (tùy chọn)"
                          placeholderTextColor={colors.textMuted}
                          multiline
                          style={[
                            styles.commentInput,
                            {
                              backgroundColor: colors.surface,
                              borderColor: colors.border,
                              color: colors.text,
                            },
                          ]}
                        />

                        <AppButton
                          title="Gửi đánh giá"
                          loading={submittingProductId === productId}
                          onPress={() => void handleSubmitProduct(productId)}
                        />
                      </>
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
