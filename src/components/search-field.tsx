import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

export interface SearchFieldProps {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
}

export function SearchField({ value, onChangeText, placeholder = 'Search' }: SearchFieldProps) {
  const { colors, fonts, radius, spacing, typeScale } = useTheme();

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: colors.surfaceAlt,
          borderRadius: radius.pill,
          paddingHorizontal: spacing.md,
          marginBottom: spacing.md,
        },
      ]}
    >
      <Ionicons name="search" size={18} color={colors.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel={placeholder}
        style={[
          styles.input,
          {
            color: colors.text,
            fontFamily: fonts.body,
            fontSize: typeScale.body,
            marginLeft: spacing.sm,
          },
        ]}
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
  },
});
