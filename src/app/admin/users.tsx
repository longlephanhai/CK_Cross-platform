import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { StatusBanner } from '@/components/ui/status-banner';
import { Layout, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import { ADMIN_ROLE_PRESETS } from '@/types/auth.types';

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FieldErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  password?: string;
  roleId?: string;
}

export default function AdminUsersScreen() {
  const { colors } = useTheme();
  const { createUser } = useAuth();
  const { width } = useWindowDimensions();

  const isWide = width >= Layout.desktopBreakpoint;

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [useCustomRoleId, setUseCustomRoleId] = useState(false);
  const [roleId, setRoleId] = useState<string>(ADMIN_ROLE_PRESETS[0].roleId);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);

  const clearError = (field: keyof FieldErrors) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const validate = (): boolean => {
    const errors: FieldErrors = {};
    if (!firstName.trim()) errors.firstName = 'Vui lòng nhập tên.';
    if (!lastName.trim()) errors.lastName = 'Vui lòng nhập họ.';
    if (!email.trim()) {
      errors.email = 'Vui lòng nhập email.';
    } else if (!EMAIL_REGEX.test(email.trim())) {
      errors.email = 'Email không hợp lệ.';
    }
    if (!password || password.length < 6) {
      errors.password = 'Mật khẩu cần tối thiểu 6 ký tự.';
    }
    if (!OBJECT_ID_REGEX.test(roleId.trim())) {
      errors.roleId = 'Role ID phải là chuỗi 24 ký tự hex.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreate = async () => {
    setFeedback(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      await createUser({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: normalizedEmail,
        password,
        roles: [roleId.trim()],
      });

      setFeedback({
        tone: 'success',
        text: `Đã tạo tài khoản ${normalizedEmail} thành công.`,
      });
      setFirstName('');
      setLastName('');
      setEmail('');
      setPassword('');
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: extractApiErrorMessage(error),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View
      style={[
        styles.card,
        Shadows.sm,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}>
      <View style={styles.cardHeader}>
        <Text style={[styles.title, { color: colors.text }]}>Tạo tài khoản nhân sự</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Thêm tài khoản quản trị viên hoặc kế toán mới vào hệ thống.
        </Text>
      </View>

      {feedback ? <StatusBanner tone={feedback.tone} message={feedback.text} /> : null}

      <View style={[styles.row, !isWide && styles.column]}>
        <View style={styles.field}>
          <AppInput
            label="Họ"
            placeholder="Nhập họ"
            value={lastName}
            onChangeText={(text) => {
              setLastName(text);
              clearError('lastName');
            }}
            autoCapitalize="words"
            error={fieldErrors.lastName}
          />
        </View>
        <View style={styles.field}>
          <AppInput
            label="Tên"
            placeholder="Nhập tên"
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

      <View style={[styles.row, !isWide && styles.column]}>
        <View style={styles.field}>
          <AppInput
            label="Email"
            leftIcon="mail-outline"
            placeholder="Nhập email nhân sự"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              clearError('email');
            }}
            keyboardType="email-address"
            error={fieldErrors.email}
          />
        </View>
        <View style={styles.field}>
          <AppInput
            label="Mật khẩu"
            leftIcon="key-outline"
            placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              clearError('password');
            }}
            isPassword
            error={fieldErrors.password}
          />
        </View>
      </View>

      <View style={styles.roleSection}>
        <Text style={[styles.roleLabel, { color: colors.text }]}>Phân quyền (Role ID)</Text>
        <View style={styles.roleChips}>
          {ADMIN_ROLE_PRESETS.map((preset) => {
            const selected = !useCustomRoleId && roleId === preset.roleId;
            return (
              <Pressable
                key={preset.key}
                onPress={() => {
                  setUseCustomRoleId(false);
                  setRoleId(preset.roleId);
                  clearError('roleId');
                }}
                style={[
                  styles.roleChip,
                  {
                    backgroundColor: selected ? colors.primarySoft : colors.surfaceElevated,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.roleChipText,
                    { color: selected ? colors.primary : colors.textSecondary },
                  ]}>
                  {preset.label}
                </Text>
              </Pressable>
            );
          })}

          <Pressable
            onPress={() => {
              setUseCustomRoleId(true);
              clearError('roleId');
            }}
            style={[
              styles.roleChip,
              {
                backgroundColor: useCustomRoleId ? colors.primarySoft : colors.surfaceElevated,
                borderColor: useCustomRoleId ? colors.primary : colors.border,
              },
            ]}>
            <Text
              style={[
                styles.roleChipText,
                { color: useCustomRoleId ? colors.primary : colors.textSecondary },
              ]}>
              Role ID khác
            </Text>
          </Pressable>
        </View>

        {useCustomRoleId ? (
          <AppInput
            label="Role ID"
            leftIcon="id-card-outline"
            placeholder="Nhập Role ID (24 ký tự hex)"
            value={roleId}
            onChangeText={(text) => {
              setRoleId(text);
              clearError('roleId');
            }}
            error={fieldErrors.roleId}
          />
        ) : null}
      </View>

      <View style={styles.actions}>
        <AppButton title="Tạo tài khoản" onPress={handleCreate} loading={submitting} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.xl,
    gap: Spacing.lg,
    maxWidth: 760,
  },
  cardHeader: {
    gap: Spacing.xs,
  },
  title: {
    ...Typography.h2,
  },
  subtitle: {
    ...Typography.body,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.lg,
  },
  column: {
    flexDirection: 'column',
  },
  field: {
    flex: 1,
  },
  roleSection: {
    gap: Spacing.sm,
  },
  roleLabel: {
    ...Typography.label,
  },
  roleChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  roleChip: {
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 3,
  },
  roleChipText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginTop: Spacing.xs,
  },
});
