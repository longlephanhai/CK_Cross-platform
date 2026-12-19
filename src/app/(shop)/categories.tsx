import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { StatusBanner } from '@/components/ui/status-banner';
import { TactilePressable } from '@/components/ui/tactile-pressable';
import { Layout, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { categoryApi } from '@/services/api/category.api';
import { extractApiErrorMessage } from '@/services/api/client';
import { Category } from '@/types/category.types';

export default function ShopCategoriesScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [categories, setCategories] = useState<Category[]>([]);
  const [expandedIds, setExpandedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await categoryApi.getList({ isActive: true, sort: 'hierarchy' });
      setCategories(list);
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const rootCategories = useMemo(
    () => categories.filter((c) => !c.parentId),
    [categories],
  );

  const childrenMap = useMemo(() => {
    const map = new Map<number, Category[]>();
    for (const cat of categories) {
      if (cat.parentId) {
        const list = map.get(cat.parentId) ?? [];
        list.push(cat);
        map.set(cat.parentId, list);
      }
    }
    return map;
  }, [categories]);

  const expandedSet = useMemo(() => new Set(expandedIds), [expandedIds]);

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const openCategoryProducts = (categoryId: number) => {
    router.push({
      pathname: '/(shop)',
      params: { categoryId: String(categoryId) },
    });
  };

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: colors.background },
        Platform.OS === 'web' && ({ overflowX: 'hidden' } as unknown as object),
      ]}
      edges={['top']}>
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Danh mục sản phẩm</Text>
        <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
          Chọn ngành hàng hoặc danh mục con để xem sản phẩm
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Spacing['2xl'] + insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}>
        {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.centerText, { color: colors.textSecondary }]}>
              Đang tải danh mục...
            </Text>
          </View>
        ) : rootCategories.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <Ionicons name="folder-open-outline" size={36} color={colors.textMuted} />
            <Text style={[styles.centerText, { color: colors.textSecondary }]}>
              Chưa có danh mục nào khả dụng.
            </Text>
          </View>
        ) : (
          rootCategories.map((root) => {
            const children = childrenMap.get(root.id) ?? [];
            const isExpanded = expandedSet.has(root.id);

            return (
              <View
                key={root.id}
                style={[
                  styles.groupCard,
                  Shadows.sm,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <View style={styles.rootRow}>
                  <TactilePressable
                    onPress={() => openCategoryProducts(root.id)}
                    pressScale={0.985}
                    style={styles.rootMain}>
                    <View
                      style={[
                        styles.rootIcon,
                        { backgroundColor: colors.primarySoft },
                      ]}>
                      <Ionicons name="folder-outline" size={20} color={colors.primary} />
                    </View>
                    <View style={styles.rootInfo}>
                      <Text style={[styles.rootName, { color: colors.text }]} numberOfLines={1}>
                        {root.name}
                      </Text>
                      {root.description ? (
                        <Text
                          style={[styles.rootDesc, { color: colors.textSecondary }]}
                          numberOfLines={1}>
                          {root.description}
                        </Text>
                      ) : null}
                    </View>
                  </TactilePressable>

                  {children.length > 0 ? (
                    <TactilePressable
                      onPress={() => toggleExpand(root.id)}
                      minTapTarget
                      pressScale={0.92}
                      style={[
                        styles.expandBtn,
                        {
                          backgroundColor: isExpanded
                            ? colors.primarySoft
                            : colors.surfaceElevated,
                          borderColor: isExpanded ? colors.primary : colors.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.expandText,
                          { color: isExpanded ? colors.primary : colors.textSecondary },
                        ]}>
                        {children.length}
                      </Text>
                      <Ionicons
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={16}
                        color={isExpanded ? colors.primary : colors.textSecondary}
                      />
                    </TactilePressable>
                  ) : (
                    <TactilePressable
                      onPress={() => openCategoryProducts(root.id)}
                      minTapTarget
                      pressScale={0.92}
                      style={styles.arrowBtn}>
                      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                    </TactilePressable>
                  )}
                </View>

                {isExpanded && children.length > 0 ? (
                  <View style={[styles.childrenList, { borderTopColor: colors.border }]}>
                    {children.map((child) => (
                      <TactilePressable
                        key={child.id}
                        onPress={() => openCategoryProducts(child.id)}
                        pressScale={0.985}
                        style={[
                          styles.childItem,
                          { backgroundColor: colors.surfaceElevated },
                        ]}>
                        <View style={styles.childLeft}>
                          <Ionicons
                            name="return-down-forward-outline"
                            size={16}
                            color={colors.primary}
                          />
                          <Text style={[styles.childName, { color: colors.text }]} numberOfLines={1}>
                            {child.name}
                          </Text>
                        </View>
                        <Ionicons
                          name="chevron-forward"
                          size={16}
                          color={colors.textMuted}
                        />
                      </TactilePressable>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    width: '100%',
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    gap: 2,
  },
  headerTitle: {
    ...Typography.h2,
  },
  headerSub: {
    ...Typography.caption,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    gap: Spacing.md,
    maxWidth: Layout.contentMaxWidth,
    width: '100%',
    alignSelf: 'center',
  },
  centerBox: {
    paddingVertical: Spacing['2xl'],
    alignItems: 'center',
    gap: Spacing.md,
  },
  centerText: {
    ...Typography.body,
    textAlign: 'center',
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  groupCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  rootRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
    minWidth: 0,
  },
  rootMain: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  rootIcon: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rootInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rootName: {
    ...Typography.h3,
  },
  rootDesc: {
    ...Typography.caption,
  },
  expandBtn: {
    minWidth: 48,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm + 2,
    flexShrink: 0,
  },
  expandText: {
    ...Typography.caption,
    fontWeight: '700',
  },
  arrowBtn: {
    width: 44,
    height: 44,
    flexShrink: 0,
  },
  childrenList: {
    borderTopWidth: 1,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  childItem: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  childLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  childName: {
    ...Typography.bodyMedium,
    flex: 1,
  },
});
