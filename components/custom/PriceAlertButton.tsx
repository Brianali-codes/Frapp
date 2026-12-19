import React, { useEffect, useState } from 'react';
import { Modal, Pressable, TextInput, View, KeyboardAvoidingView, Platform } from 'react-native';
import Notification from 'iconsax-react-nativejs/dist/cjs/Notification';
import Trash from 'iconsax-react-nativejs/dist/cjs/Trash';
import { ThemedText } from '@/components/ThemedText';
import { useCustomTheme } from '@/context/ThemeContext';
import {
  PriceAlert,
  getPriceAlertForGame,
  savePriceAlert,
  removePriceAlert,
} from '@/lib/priceAlerts';

interface PriceAlertButtonProps {
  dealId: string;
  gameID?: string;
  title: string;
  currentPrice: number;
  historicLowPrice?: number;
  thumbnail?: string;
}

export default function PriceAlertButton({
  dealId,
  gameID,
  title,
  currentPrice,
  historicLowPrice,
  thumbnail,
}: PriceAlertButtonProps) {
  const { themeMode } = useCustomTheme();
  const isDark = themeMode === 'dark';

  const [existingAlert, setExistingAlert] = useState<PriceAlert | null>(null);
  const [promptVisible, setPromptVisible] = useState(false);
  const [priceInput, setPriceInput] = useState('');

  useEffect(() => {
    let mounted = true;
    getPriceAlertForGame(dealId, gameID).then((found) => {
      if (mounted) setExistingAlert(found);
    });
    return () => {
      mounted = false;
    };
  }, [dealId, gameID]);

  const openPrompt = () => {
    const defaultTarget = existingAlert
      ? existingAlert.targetPrice.toFixed(2)
      : Math.max(1, currentPrice * 0.75).toFixed(2);
    setPriceInput(defaultTarget);
    setPromptVisible(true);
  };

  const handleSave = async () => {
    const parsed = parseFloat(priceInput);
    if (Number.isNaN(parsed) || parsed < 0) return;

    const newAlert: PriceAlert = {
      id: dealId,
      gameID,
      title,
      targetPrice: parsed,
      initialPrice: currentPrice,
      thumbnail,
      createdAt: Date.now(),
    };

    await savePriceAlert(newAlert);
    setExistingAlert(newAlert);
    setPromptVisible(false);
  };

  const handleRemove = async () => {
    await removePriceAlert(dealId, gameID);
    setExistingAlert(null);
    setPromptVisible(false);
  };

  const cardBg = isDark ? '#1e1e24' : '#ffffff';
  const inputBg = isDark ? '#2c2c35' : '#f1f2f6';
  const borderColor = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)';
  const isActive = Boolean(existingAlert);

  const quickPresets = [
    { label: '-25%', value: Math.max(0.99, currentPrice * 0.75) },
    { label: '-50%', value: Math.max(0.99, currentPrice * 0.5) },
    ...(historicLowPrice && historicLowPrice < currentPrice
      ? [{ label: `Historic Low ($${historicLowPrice.toFixed(2)})`, value: historicLowPrice }]
      : []),
  ];

  return (
    <>
      <Pressable
        onPress={openPrompt}
        className="flex-row items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border active:opacity-75"
        style={{
          backgroundColor: isActive
            ? 'rgba(147, 51, 234, 0.18)'
            : isDark
              ? 'rgba(255,255,255,0.05)'
              : 'rgba(0,0,0,0.03)',
          borderColor: isActive ? '#9333ea' : borderColor,
        }}
      >
        <Notification
          size="18"
          color={isActive ? '#a855f7' : isDark ? '#e4e4e7' : '#3f3f46'}
          variant={isActive ? 'Bold' : 'Outline'}
        />
        {isActive && (
          <ThemedText className="text-[11px] font-montBlack text-purple-500">
            ≤ ${existingAlert!.targetPrice.toFixed(2)}
          </ThemedText>
        )}
      </Pressable>

      <Modal
        visible={promptVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPromptVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 bg-black/60 justify-center px-5"
        >
          <View
            style={{ backgroundColor: cardBg, borderColor }}
            className="rounded-3xl p-5 border"
          >
            <ThemedText className="font-montBlack text-base mb-1">
              Set Price Drop Alert
            </ThemedText>
            <ThemedText className="font-mont text-xs opacity-70 mb-4" numberOfLines={2}>
              Notify me when {title} drops to or below: (Currently ${currentPrice.toFixed(2)})
            </ThemedText>

            {/* Target Price Input */}
            <View
              style={{ backgroundColor: inputBg, borderColor }}
              className="flex-row items-center rounded-2xl px-4 py-3 border mb-3"
            >
              <ThemedText className="font-montBlack text-lg text-purple-500 mr-1">$</ThemedText>
              <TextInput
                value={priceInput}
                onChangeText={setPriceInput}
                keyboardType="decimal-pad"
                placeholder="9.99"
                placeholderTextColor={isDark ? '#71717a' : '#a1a1aa'}
                style={{ color: isDark ? '#ffffff' : '#18181b' }}
                className="flex-1 font-montBlack text-lg"
                autoFocus
              />
            </View>

            {/* Quick Preset Chips */}
            <View className="flex-row flex-wrap gap-2 mb-5">
              {quickPresets.map((preset) => (
                <Pressable
                  key={preset.label}
                  onPress={() => setPriceInput(preset.value.toFixed(2))}
                  style={{ backgroundColor: inputBg, borderColor }}
                  className="px-3 py-1.5 rounded-full border active:opacity-70"
                >
                  <ThemedText className="text-[11px] font-montBold text-purple-500">
                    {preset.label}
                  </ThemedText>
                </Pressable>
              ))}
            </View>

            {/* Action Buttons */}
            <View className="flex-row items-center gap-2">
              {isActive && (
                <Pressable
                  onPress={handleRemove}
                  className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 active:opacity-70"
                >
                  <Trash size="18" color="#ef4444" variant="Outline" />
                </Pressable>
              )}

              <Pressable
                onPress={() => setPromptVisible(false)}
                style={{ backgroundColor: inputBg }}
                className="flex-1 py-3 rounded-xl items-center active:opacity-70"
              >
                <ThemedText className="font-montBold text-xs">Cancel</ThemedText>
              </Pressable>

              <Pressable
                onPress={handleSave}
                className="flex-1 py-3 rounded-xl bg-purple-600 items-center active:opacity-80"
              >
                <ThemedText className="font-montBlack text-xs text-white">
                  {isActive ? 'Update Alert' : 'Set Alert'}
                </ThemedText>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}