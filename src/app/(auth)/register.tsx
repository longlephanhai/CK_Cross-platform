import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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

interface FieldErrors {
  lastName?: string;
  firstName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export default function RegisterScreen() {
  const { colors } = useTheme();
  const { register } = useAuth();
  const router = useRouter();

  const [lastName, setLastName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = (): boolean => {
    const errors: FieldErrors = {};
    if (!lastName.trim()) {
      errors.lastName = 'Vui lòng nhập họ.';
    }
    if (!firstName.trim()) {
      errors.firstName = 'Vui lòng nhập tên.';
    }
    if (!email.trim() || !email.includes('@')) {
      errors.email = 'Vui lòng nhập email hợp lệ.';
    }
    if (password.length < 6) {
      errors.password = 'Mật khẩu tối thiểu 6 ký tự.';
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Mật khẩu xác nhận không khớp.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRegister = async () => {
    setApiError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      await register({
        lastName: lastName.trim(),
        firstName: firstName.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
    } catch (error) {
      setApiError(extractApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <View
            style={[
              styles.card,
              Shadows.md,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={styles.topRow}>
              <Pressable
                onPress={() => router.replace('/(shop)')}
                style={styles.backLink}
                hitSlop={8}>
                <Ionicons name="arrow-back" size={18} color={colors.textSecondary} />
                <Text style={[styles.backLinkText, { color: colors.textSecondary }]}>
                  Cửa hàng
                </Text>
              </Pressable>
            </View>

            <View style={styles.cardHeader}>
              <View style={[styles.iconBadge, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="person-add-outline" size={24} color={colors.primary} />
              </View>
              <Text style={[styles.cardTitle, { color: colors.text }]}>Đăng ký tài khoản</Text>
              <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
                Tạo tài khoản khách hàng để mua sắm và theo dõi đơn hàng.
              </Text>
            </View>

            {apiError ? <StatusBanner tone="error" message={apiError} /> : null}

            <View style={styles.rowTwo}>
              <View style={styles.flexItem}>
                <AppInput
                  label="Họ"
                  placeholder="Nhập họ"
                  value={lastName}
                  onChangeText={(text) => {
                    setLastName(text);
                    if (fieldErrors.lastName) {
                      setFieldErrors((prev) => ({ ...prev, lastName: undefined }));
                    }
                  }}
                  autoCapitalize="words"
                  error={fieldErrors.lastName}
                />
              </View>
              <View style={styles.flexItem}>
                <AppInput
                  label="Tên"
                  placeholder="Nhập tên"
                  value={firstName}
                  onChangeText={(text) => {
                    setFirstName(text);
                    if (fieldErrors.firstName) {
                      setFieldErrors((prev) => ({ ...prev, firstName: undefined }));
                    }
                  }}
                  autoCapitalize="words"
                  error={fieldErrors.firstName}
                />
              </View>
            </View>

            <AppInput
              label="Email"
              leftIcon="mail-outline"
              placeholder="Nhập địa chỉ email"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              keyboardType="email-address"
              autoComplete="email"
              error={fieldErrors.email}
            />

            <AppInput
              label="Mật khẩu"
              leftIcon="key-outline"
              placeholder="Tối thiểu 6 ký tự"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              isPassword
              error={fieldErrors.password}
            />

            <AppInput
              label="Xác nhận mật khẩu"
              leftIcon="checkmark-circle-outline"
              placeholder="Nhập lại mật khẩu"
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }
              }}
              isPassword
              returnKeyType="done"
              onSubmitEditing={handleRegister}
              error={fieldErrors.confirmPassword}
            />

            <AppButton title="Đăng ký" onPress={handleRegister} loading={submitting} />

            <View style={styles.footerRow}>
              <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                Đã có tài khoản?
              </Text>
              <Pressable onPress={() => router.replace('/(auth)/login')} hitSlop={6}>
                <Text style={[styles.footerLink, { color: colors.primary }]}>Đăng nhập ngay</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: Layout.authCardMaxWidth,
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  backLinkText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  cardHeader: {
    alignItems: 'center',
    gap: Spacing.xs + 2,
    marginBottom: Spacing.xs,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  cardTitle: {
    ...Typography.h2,
    textAlign: 'center',
  },
  cardSubtitle: {
    ...Typography.body,
    textAlign: 'center',
  },
  rowTwo: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  flexItem: {
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  footerText: {
    ...Typography.body,
  },
  footerLink: {
    ...Typography.bodyMedium,
    fontWeight: '700',
  },
});
