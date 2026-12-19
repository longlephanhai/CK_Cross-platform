import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { StatusBanner } from '@/components/ui/status-banner';
import { Layout, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import { tokenStorage } from '@/services/storage/token-storage';

export type LoginScreenMode = 'shop' | 'admin';

interface FieldErrors {
  username?: string;
  password?: string;
}

interface HighlightItem {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  desc: string;
}

const MODE_CONFIG: Record<
  LoginScreenMode,
  {
    brandName: string;
    brandTag: string;
    brandIcon: keyof typeof Ionicons.glyphMap;
    pillIcon: keyof typeof Ionicons.glyphMap;
    pillLabel: string;
    formTitle: string;
    formSubtitle: string;
    emailPlaceholder: string;
    heroHeadline: string;
    heroDesc: string;
    copyright: string;
    highlights: HighlightItem[];
  }
> = {
  shop: {
    brandName: 'E-Shop',
    brandTag: 'Mua sắm trực tuyến đa ngành hàng',
    brandIcon: 'bag-handle-outline',
    pillIcon: 'person-outline',
    pillLabel: 'Khách hàng',
    formTitle: 'Đăng nhập mua sắm',
    formSubtitle: 'Đăng nhập để quản lý đơn hàng và trải nghiệm mua sắm nhanh chóng.',
    emailPlaceholder: 'Nhập email khách hàng',
    heroHeadline: 'Mua sắm dễ dàng,\nđa dạng ngành hàng.',
    heroDesc: 'Khám phá hàng trăm sản phẩm thuộc nhiều ngành hàng với nhiều phiên bản và ưu đãi.',
    copyright: '© 2026 E-Shop',
    highlights: [
      {
        icon: 'grid-outline',
        title: 'Đa dạng danh mục',
        desc: 'Tìm kiếm nhanh theo ngành hàng, thương hiệu và mức giá.',
      },
      {
        icon: 'pricetags-outline',
        title: 'Nhiều phiên bản SKU',
        desc: 'So sánh lựa chọn, xem thông số chi tiết và giá minh bạch.',
      },
      {
        icon: 'shield-checkmark-outline',
        title: 'Tài khoản bảo mật',
        desc: 'Đăng nhập an toàn, đồng bộ thông tin khách hàng.',
      },
    ],
  },
  admin: {
    brandName: 'Admin Portal',
    brandTag: 'Hệ thống quản trị vận hành',
    brandIcon: 'layers-outline',
    pillIcon: 'lock-closed-outline',
    pillLabel: 'Cổng quản trị',
    formTitle: 'Đăng nhập quản trị',
    formSubtitle: 'Chỉ dành cho quản trị viên và nhân viên vận hành được cấp tài khoản.',
    emailPlaceholder: 'Nhập email quản trị',
    heroHeadline: 'Quản lý tập trung,\nvận hành chính xác.',
    heroDesc: 'Không gian làm việc thống nhất cho quản trị danh mục, sản phẩm và phát hành hóa đơn.',
    copyright: '© 2026 Admin Portal',
    highlights: [
      {
        icon: 'folder-open-outline',
        title: 'Danh mục & Sản phẩm',
        desc: 'Tổ chức danh mục, quản lý biến thể SKU và giá bán tập trung.',
      },
      {
        icon: 'receipt-outline',
        title: 'Hóa đơn điện tử',
        desc: 'Khởi tạo chứng từ nhanh chóng, xuất PDF và gửi khách hàng.',
      },
      {
        icon: 'shield-checkmark-outline',
        title: 'Kiểm soát phân quyền',
        desc: 'Quản trị nhân sự, kế toán và bảo vệ dữ liệu theo vai trò.',
      },
    ],
  },
};

export function LoginScreenView({ mode }: { mode: LoginScreenMode }) {
  const { colors } = useTheme();
  const { signIn } = useAuth();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= Layout.desktopBreakpoint;
  const config = MODE_CONFIG[mode];
  const isAdminMode = mode === 'admin';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void tokenStorage.getRememberedUsername().then((saved) => {
      if (active && saved) {
        setUsername(saved);
        setRememberMe(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const validate = (): boolean => {
    const errors: FieldErrors = {};
    if (!username.trim()) {
      errors.username = 'Vui lòng nhập email hoặc tên đăng nhập.';
    }
    if (!password) {
      errors.password = 'Vui lòng nhập mật khẩu.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleLogin = async () => {
    setApiError(null);
    if (!validate()) return;

    const trimmedUsername = username.trim();
    setSubmitting(true);
    try {
      await signIn(
        {
          username: trimmedUsername,
          password,
        },
        isAdminMode ? { requireStaffOrAdmin: true } : undefined,
      );

      if (rememberMe) {
        await tokenStorage.saveRememberedUsername(trimmedUsername);
      } else {
        await tokenStorage.clearRememberedUsername();
      }
    } catch (error) {
      setApiError(extractApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const formCard = (
    <View
      style={[
        styles.card,
        Shadows.md,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}>
      <View style={styles.cardHeader}>
        <View style={[styles.pill, { backgroundColor: colors.primarySoft }]}>
          <Ionicons name={config.pillIcon} size={13} color={colors.primary} />
          <Text style={[styles.pillText, { color: colors.primary }]}>{config.pillLabel}</Text>
        </View>
        <Text style={[styles.formTitle, { color: colors.text }]}>{config.formTitle}</Text>
        <Text style={[styles.formSubtitle, { color: colors.textSecondary }]}>
          {config.formSubtitle}
        </Text>
      </View>

      {apiError ? <StatusBanner tone="error" message={apiError} /> : null}

      <View style={styles.inputsGroup}>
        <AppInput
          label="Email / Tên đăng nhập"
          leftIcon="person-outline"
          placeholder={config.emailPlaceholder}
          value={username}
          onChangeText={(text) => {
            setUsername(text);
            if (fieldErrors.username) {
              setFieldErrors((prev) => ({ ...prev, username: undefined }));
            }
          }}
          keyboardType="email-address"
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
          error={fieldErrors.username}
        />

        <AppInput
          label="Mật khẩu"
          leftIcon="key-outline"
          placeholder="Nhập mật khẩu"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            if (fieldErrors.password) {
              setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }
          }}
          isPassword
          autoComplete="password"
          textContentType="password"
          returnKeyType="done"
          onSubmitEditing={handleLogin}
          error={fieldErrors.password}
        />
      </View>

      <Pressable
        onPress={() => setRememberMe((prev) => !prev)}
        hitSlop={6}
        style={styles.rememberRow}>
        <View
          style={[
            styles.checkbox,
            {
              backgroundColor: rememberMe ? colors.primary : 'transparent',
              borderColor: rememberMe ? colors.primary : colors.border,
            },
          ]}>
          {rememberMe ? (
            <Ionicons name="checkmark" size={13} color={colors.primaryText} />
          ) : null}
        </View>
        <Text style={[styles.rememberText, { color: colors.textSecondary }]}>
          Ghi nhớ tên đăng nhập
        </Text>
      </Pressable>

      <AppButton title="Đăng nhập" onPress={handleLogin} loading={submitting} />

      <View style={styles.authLinksRow}>
        {!isAdminMode ? (
          <Pressable onPress={() => router.push('/(auth)/register')} hitSlop={6}>
            <Text style={[styles.authLinkText, { color: colors.primary }]}>
              Chưa có tài khoản? Đăng ký ngay
            </Text>
          </Pressable>
        ) : null}

        <Pressable onPress={() => router.replace('/(shop)')} hitSlop={6}>
          <Text style={[styles.authLinkSecondary, { color: colors.textSecondary }]}>
            {isAdminMode ? '← Quay về trang cửa hàng' : 'Tiếp tục xem cửa hàng →'}
          </Text>
        </Pressable>

        {!isAdminMode ? (
          <Pressable onPress={() => router.replace('/(auth)/admin-login')} hitSlop={6}>
            <Text style={[styles.authLinkMuted, { color: colors.textMuted }]}>
              Đăng nhập Cổng quản trị
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
        <Ionicons name="shield-outline" size={14} color={colors.textMuted} />
        <Text style={[styles.cardFooterText, { color: colors.textMuted }]}>
          Kết nối bảo mật • Phiên làm việc được mã hóa
        </Text>
      </View>
    </View>
  );

  if (isDesktop) {
    return (
      <View style={[styles.desktopRoot, { backgroundColor: colors.background }]}>
        <View style={[styles.brandPanel, { backgroundColor: colors.sidebarBg }]}>
          <View style={[styles.decorCircleLarge, { backgroundColor: colors.primary }]} />
          <View style={[styles.decorCircleSmall, { backgroundColor: colors.primary }]} />

          <View style={styles.brandTop}>
            <View style={[styles.brandMark, { backgroundColor: colors.primary }]}>
              <Ionicons name={config.brandIcon} size={22} color={colors.primaryText} />
            </View>
            <View>
              <Text style={[styles.brandName, { color: colors.sidebarTextActive }]}>
                {config.brandName}
              </Text>
              <Text style={[styles.brandTag, { color: colors.sidebarText }]}>
                {config.brandTag}
              </Text>
            </View>
          </View>

          <View style={styles.heroBlock}>
            <Text style={[styles.heroHeadline, { color: colors.sidebarTextActive }]}>
              {config.heroHeadline}
            </Text>
            <Text style={[styles.heroDesc, { color: colors.sidebarText }]}>
              {config.heroDesc}
            </Text>

            <View style={styles.highlightsList}>
              {config.highlights.map((item) => (
                <View
                  key={item.title}
                  style={[
                    styles.highlightCard,
                    {
                      backgroundColor: colors.sidebarItemActive,
                      borderColor: colors.sidebarBorder,
                    },
                  ]}>
                  <View style={[styles.highlightIcon, { backgroundColor: colors.primary }]}>
                    <Ionicons name={item.icon} size={18} color={colors.primaryText} />
                  </View>
                  <View style={styles.highlightText}>
                    <Text style={[styles.highlightTitle, { color: colors.sidebarTextActive }]}>
                      {item.title}
                    </Text>
                    <Text style={[styles.highlightDesc, { color: colors.sidebarText }]}>
                      {item.desc}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          <Text style={[styles.copyright, { color: colors.sidebarText }]}>
            {config.copyright}
          </Text>
        </View>

        <ScrollView
          style={styles.rightScroll}
          contentContainerStyle={styles.rightScrollContent}
          keyboardShouldPersistTaps="handled">
          <View style={styles.formContainer}>{formCard}</View>
        </ScrollView>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.mobileSafe, { backgroundColor: colors.sidebarBg }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          style={[styles.mobileScroll, { backgroundColor: colors.background }]}
          contentContainerStyle={styles.mobileScrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={[styles.mobileHero, { backgroundColor: colors.sidebarBg }]}>
            <View style={[styles.mobileDecor, { backgroundColor: colors.primary }]} />
            <View style={styles.mobileBrandRow}>
              <View style={[styles.brandMark, { backgroundColor: colors.primary }]}>
                <Ionicons name={config.brandIcon} size={22} color={colors.primaryText} />
              </View>
              <View>
                <Text style={[styles.brandName, { color: colors.sidebarTextActive }]}>
                  {config.brandName}
                </Text>
                <Text style={[styles.brandTag, { color: colors.sidebarText }]}>
                  {config.brandTag}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.mobileCardWrap}>{formCard}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  desktopRoot: {
    flex: 1,
    flexDirection: 'row',
  },
  brandPanel: {
    width: '45%',
    maxWidth: 580,
    minWidth: 380,
    padding: Spacing['2xl'],
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
  },
  decorCircleLarge: {
    position: 'absolute',
    width: 340,
    height: 340,
    borderRadius: Radii.full,
    opacity: 0.12,
    top: -90,
    right: -110,
  },
  decorCircleSmall: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: Radii.full,
    opacity: 0.1,
    bottom: -60,
    left: -70,
  },
  brandTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  brandMark: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    ...Typography.h3,
    fontSize: 18,
  },
  brandTag: {
    ...Typography.caption,
  },
  heroBlock: {
    gap: Spacing.lg,
    marginVertical: Spacing.xl,
  },
  heroHeadline: {
    fontSize: 32,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  heroDesc: {
    ...Typography.body,
    fontSize: 15,
    lineHeight: 23,
  },
  highlightsList: {
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  highlightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md + 2,
    borderRadius: Radii.lg,
    borderWidth: 1,
  },
  highlightIcon: {
    width: 36,
    height: 36,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightText: {
    flex: 1,
    gap: 2,
  },
  highlightTitle: {
    ...Typography.label,
    fontSize: 14,
  },
  highlightDesc: {
    ...Typography.caption,
    lineHeight: 17,
  },
  copyright: {
    ...Typography.caption,
    opacity: 0.75,
  },
  rightScroll: {
    flex: 1,
  },
  rightScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing['2xl'],
  },
  formContainer: {
    width: '100%',
    maxWidth: 440,
  },
  card: {
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing['2xl'],
    gap: Spacing.lg,
  },
  cardHeader: {
    gap: Spacing.xs + 2,
  },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 1,
    borderRadius: Radii.full,
    marginBottom: Spacing.xs,
  },
  pillText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  formTitle: {
    ...Typography.h1,
  },
  formSubtitle: {
    ...Typography.body,
  },
  inputsGroup: {
    gap: Spacing.md + 2,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    alignSelf: 'flex-start',
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rememberText: {
    ...Typography.caption,
    fontSize: 13,
    fontWeight: '500',
  },
  authLinksRow: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  authLinkText: {
    ...Typography.bodyMedium,
    fontWeight: '600',
  },
  authLinkSecondary: {
    ...Typography.caption,
    fontWeight: '600',
  },
  authLinkMuted: {
    ...Typography.caption,
    textDecorationLine: 'underline',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs + 2,
    paddingTop: Spacing.lg,
    marginTop: Spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cardFooterText: {
    ...Typography.caption,
  },
  mobileSafe: {
    flex: 1,
  },
  mobileScroll: {
    flex: 1,
  },
  mobileScrollContent: {
    flexGrow: 1,
    paddingBottom: Spacing['2xl'],
  },
  mobileHero: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing['3xl'],
    borderBottomLeftRadius: Radii.xl,
    borderBottomRightRadius: Radii.xl,
    overflow: 'hidden',
    position: 'relative',
  },
  mobileDecor: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: Radii.full,
    opacity: 0.14,
    top: -60,
    right: -40,
  },
  mobileBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  mobileCardWrap: {
    paddingHorizontal: Spacing.lg,
    marginTop: -Spacing.xl,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
});
