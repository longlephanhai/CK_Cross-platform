import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { AuthHeader } from '@/components/ui/auth-header';
import { ScreenContainer } from '@/components/ui/screen-container';
import { StatusBanner } from '@/components/ui/status-banner';
import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import { DEFAULT_ROLE_ID } from '@/types/auth.types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FieldErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export default function RegisterScreen() {
  const { colors } = useTheme();
  const { createUser } = useAuth();
  const router = useRouter();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const clearError = (field: keyof FieldErrors) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const validate = (): boolean => {
    const errors: FieldErrors = {};

    if (!firstName.trim()) {
      errors.firstName = 'Vui lòng nhập tên.';
    }
    if (!lastName.trim()) {
      errors.lastName = 'Vui lòng nhập họ.';
    }
    if (!email.trim()) {
      errors.email = 'Vui lòng nhập email.';
    } else if (!EMAIL_REGEX.test(email.trim())) {
      errors.email = 'Email không hợp lệ.';
    }
    if (!password) {
      errors.password = 'Vui lòng nhập mật khẩu.';
    } else if (password.length < 6) {
      errors.password = 'Mật khẩu cần tối thiểu 6 ký tự.';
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
      const normalizedEmail = email.trim().toLowerCase();
      await createUser({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: normalizedEmail,
        password,
        roles: [DEFAULT_ROLE_ID],
      });

      router.replace({
        pathname: '/(auth)/login',
        params: { email: normalizedEmail, registered: '1' },
      });
    } catch (error) {
      setApiError(extractApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.topBar}>
        <Link href="/(auth)/login" asChild>
          <Pressable
            hitSlop={10}
            style={[
              styles.backButton,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </Pressable>
        </Link>
      </View>

      <AuthHeader
        title="Tạo tài khoản"
        subtitle="Điền thông tin để đăng ký tài khoản mới"
        icon="person-add-outline"
      />

      <View
        style={[
          styles.card,
          Shadows.md,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        {apiError ? <StatusBanner tone="error" message={apiError} /> : null}

        <View style={styles.nameRow}>
          <View style={styles.nameField}>
            <AppInput
              label="Họ"
              placeholder="Nguyễn"
              value={lastName}
              onChangeText={(text) => {
                setLastName(text);
                clearError('lastName');
              }}
              autoCapitalize="words"
              error={fieldErrors.lastName}
            />
          </View>
          <View style={styles.nameField}>
            <AppInput
              label="Tên"
              placeholder="An"
              value={firstName}
              onChangeText={(text) => {
                setFirstName(text);
                clearError('firstName');
              }}
              autoCapitalize="words"
              error={fieldErrors.firstName}
            />
          </View>
        </View>

        <AppInput
          label="Email"
          leftIcon="mail-outline"
          placeholder="user@example.com"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            clearError('email');
          }}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          error={fieldErrors.email}
        />

        <AppInput
          label="Mật khẩu"
          leftIcon="key-outline"
          placeholder="Tối thiểu 6 ký tự"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            clearError('password');
          }}
          isPassword
          textContentType="newPassword"
          error={fieldErrors.password}
        />

        <AppInput
          label="Xác nhận mật khẩu"
          leftIcon="shield-checkmark-outline"
          placeholder="Nhập lại mật khẩu"
          value={confirmPassword}
          onChangeText={(text) => {
            setConfirmPassword(text);
            clearError('confirmPassword');
          }}
          isPassword
          textContentType="newPassword"
          error={fieldErrors.confirmPassword}
        />

        <AppButton
          title="Tạo tài khoản"
          onPress={handleRegister}
          loading={submitting}
          style={styles.submitButton}
        />
      </View>

      <View style={styles.footerRow}>
        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
          Đã có tài khoản?
        </Text>
        <Link href="/(auth)/login" asChild>
          <Pressable hitSlop={8}>
            <Text style={[styles.linkText, { color: colors.primary }]}>Quay lại đăng nhập</Text>
          </Pressable>
        </Link>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  nameRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  nameField: {
    flex: 1,
  },
  submitButton: {
    marginTop: Spacing.xs,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    marginTop: Spacing.xl,
    marginBottom: Spacing.lg,
  },
  footerText: {
    ...Typography.body,
  },
  linkText: {
    ...Typography.bodyMedium,
    fontWeight: '600',
  },
});
