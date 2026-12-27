import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

const variants = {
  main: { backgroundColor: colors.main, color: colors.white },
  accent: { backgroundColor: colors.accent, color: colors.text },
  secondary: { backgroundColor: colors.card, borderColor: colors.border, color: colors.main },
  danger: { backgroundColor: colors.danger, color: colors.white },
};

export default function ActionButton({
  title,
  onPress,
  variant = 'main',
  disabled = false,
  iconName,
  large = false,
}) {
  const appearance = variants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        s[large ? 'large' : 'regular'],
        { backgroundColor: appearance.backgroundColor },
        variant === 'secondary' && { borderColor: appearance.borderColor, borderWidth: 1 },
        disabled && s.disabled,
        pressed && !disabled && s.pressed,
      ]}
    >
      {iconName && <Ionicons name={iconName} size={large ? 24 : 20} color={appearance.color} />}
      <Text style={[s.label, { color: appearance.color }, large && s.largeLabel]}>{title}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  button: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 14,
    paddingHorizontal: 18,
  },
  regular: { paddingVertical: 12 },
  large: { minHeight: 60, paddingVertical: 16, borderRadius: 17 },
  label: { fontSize: 16, fontWeight: '700' },
  largeLabel: { fontSize: 18 },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.82 },
});
