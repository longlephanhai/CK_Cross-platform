import React, { useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { Shadows } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { AiOpsSetting, UpdateAiOpsSettingsPayload } from '@/types/ai-ops.types';
import { aiOpsSettingsCardStyles as styles } from './ai-ops-settings-card.styles';

interface AiOpsSettingsCardProps {
  settings: AiOpsSetting | null;
  saving: boolean;
  reindexing: boolean;
  onSaveSettings: (payload: UpdateAiOpsSettingsPayload) => Promise<void>;
  onReindexRag: () => Promise<void>;
}

export function AiOpsSettingsCard({
  settings,
  saving,
  reindexing,
  onSaveSettings,
  onReindexRag,
}: AiOpsSettingsCardProps) {
  const { colors } = useTheme();

  const [autoApproveEnabled, setAutoApproveEnabled] = useState(true);
  const [flagCodHighValue, setFlagCodHighValue] = useState(true);
  const [maxAutoApproveTotal, setMaxAutoApproveTotal] = useState('5000000');
  const [codHighValueThreshold, setCodHighValueThreshold] = useState('2000000');
  const [maxOrdersPerHour, setMaxOrdersPerHour] = useState('3');

  useEffect(() => {
    if (!settings) return;
    setAutoApproveEnabled(settings.autoApproveEnabled);
    setFlagCodHighValue(settings.flagCodHighValue);
    setMaxAutoApproveTotal(String(settings.maxAutoApproveTotal));
    setCodHighValueThreshold(String(settings.codHighValueThreshold));
    setMaxOrdersPerHour(String(settings.maxOrdersPerHour));
  }, [settings]);

  const handleSave = async () => {
    const maxTotal = Math.max(0, Number.parseInt(maxAutoApproveTotal, 10) || 0);
    const codThreshold = Math.max(0, Number.parseInt(codHighValueThreshold, 10) || 0);
    const maxPerHour = Math.min(50, Math.max(1, Number.parseInt(maxOrdersPerHour, 10) || 3));

    await onSaveSettings({
      autoApproveEnabled,
      flagCodHighValue,
      maxAutoApproveTotal: maxTotal,
      codHighValueThreshold: codThreshold,
      maxOrdersPerHour: maxPerHour,
    });
  };

  return (
    <View
      style={[
        styles.card,
        Shadows.sm,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={[styles.title, { color: colors.text }]}>
            Cấu hình Auto-Pilot & Kho kiến thức AI
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Tự động chuyển đơn sạch từ Đã xác nhận sang Đang đóng gói, giữ lại đơn bất thường để
            Admin kiểm tra.
          </Text>
        </View>
      </View>

      <View style={[styles.switchRow, { borderTopColor: colors.border }]}>
        <View style={styles.switchTextWrap}>
          <Text style={[styles.switchLabel, { color: colors.text }]}>
            Bật tự động duyệt đơn sạch
          </Text>
          <Text style={[styles.switchHint, { color: colors.textSecondary }]}>
            Tắt nếu bạn muốn tự duyệt thủ công tất cả đơn mới.
          </Text>
        </View>
        <Switch
          value={autoApproveEnabled}
          onValueChange={setAutoApproveEnabled}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor="#FFFFFF"
        />
      </View>

      <View style={[styles.switchRow, { borderTopColor: colors.border }]}>
        <View style={styles.switchTextWrap}>
          <Text style={[styles.switchLabel, { color: colors.text }]}>
            Gắn cờ đơn COD giá trị cao
          </Text>
          <Text style={[styles.switchHint, { color: colors.textSecondary }]}>
            Giữ lại đơn thanh toán khi nhận hàng vượt ngưỡng để xác minh trước khi gói hàng.
          </Text>
        </View>
        <Switch
          value={flagCodHighValue}
          onValueChange={setFlagCodHighValue}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor="#FFFFFF"
        />
      </View>

      <View style={styles.fieldsGrid}>
        <View style={styles.fieldBox}>
          <AppInput
            label="Ngưỡng tự duyệt tối đa (VNĐ)"
            keyboardType="numeric"
            value={maxAutoApproveTotal}
            onChangeText={setMaxAutoApproveTotal}
          />
        </View>
        <View style={styles.fieldBox}>
          <AppInput
            label="Ngưỡng gắn cờ COD (VNĐ)"
            keyboardType="numeric"
            value={codHighValueThreshold}
            onChangeText={setCodHighValueThreshold}
          />
        </View>
        <View style={styles.fieldBox}>
          <AppInput
            label="Cảnh báo đặt dồn (đơn/giờ)"
            keyboardType="numeric"
            value={maxOrdersPerHour}
            onChangeText={setMaxOrdersPerHour}
          />
        </View>
      </View>

      <View style={[styles.actionsRow, { borderTopColor: colors.border }]}>
        <AppButton
          title="Lưu cấu hình Auto-Pilot"
          loading={saving}
          onPress={() => void handleSave()}
        />
        <AppButton
          title="Re-index dữ liệu AI (RAG)"
          variant="outline"
          loading={reindexing}
          onPress={() => void onReindexRag()}
        />
      </View>
    </View>
  );
}

