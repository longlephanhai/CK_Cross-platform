import { Link, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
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

interface FieldErrors {
  username?: string;
  password?: string;
}

export default function LoginScreen() {
  const { colors } = useTheme();
  const { signIn } = useAuth();
  const params = useLocalSearchParams<{ email?: string; registered?: string }>();

  const [username, setUsername] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<string | null>(
    params.registered === '1'
      ? 'Tạo tài khoản thành công. Bạn có thể đăng nhập ngay bây giờ.'
      : null,
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (params.email) {
      setUsername(params.email);
    }
    if (params.registered === '1') {
      setSuccessInfo('Tạo tài khoản thành công. Bạn có thể đăng nhập ngay bây giờ.');
    }
  }, [params.email, params.registered]);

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
    setSuccessInfo(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      await signIn({
        username: username.trim(),
        password,
      });
    } catch (error) {
      setApiError(extractApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer centered>
      <AuthHeader
        title="Đăng nhập"
        subtitle="Chào mừng bạn quay trở lại"
        icon="lock-closed-outline"
      />

      <View
        style={[
          styles.card,
          Shadows.md,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        {successInfo ? <StatusBanner tone="success" message={successInfo} /> : null}
        {apiError ? <StatusBanner tone="error" message={apiError} /> : null}

        <AppInput
          label="Email / Tên đăng nhập"
          leftIcon="person-outline"
          placeholder="admin@example.com"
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

        <AppButton
          title="Đăng nhập"
          onPress={handleLogin}
          loading={submitting}
          style={styles.submitButton}
        />
      </View>

      <View style={styles.footerRow}>
        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
          Chưa có tài khoản?
        </Text>
        <Link href="/(auth)/register" asChild>
          <Pressable hitSlop={8}>
            <Text style={[styles.linkText, { color: colors.primary }]}>Đăng ký ngay</Text>
          </Pressable>
        </Link>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    gap: Spacing.lg,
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
  },
  footerText: {
    ...Typography.body,
  },
  linkText: {
    ...Typography.bodyMedium,
    fontWeight: '600',
  },
});
