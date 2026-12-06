import { differenceInCalendarDays, format } from 'date-fns';
import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { DatePickerButtonProps } from './date-picker-button';

const FORMAT = { date: 'yyyy-MM-dd', time: 'HH:mm' } as const;

/** Applies an <input> value ("yyyy-MM-dd" or "HH:mm") onto a copy of `base`. */
function applyInputValue(base: Date, mode: 'date' | 'time', raw: string): Date | undefined {
  const parts = raw.split(/[-:]/).map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return undefined;
  const next = new Date(base);
  if (mode === 'date') {
    if (parts.length !== 3) return undefined;
    next.setFullYear(parts[0], parts[1] - 1, parts[2]);
  } else {
    if (parts.length < 2) return undefined;
    next.setHours(parts[0], parts[1], 0, 0);
  }
  return next;
}

/**
 * Web version: a hidden native <input type="date|time"> whose picker opens
 * when the wrapped content is pressed. The browser's own date/time picker
 * replaces the iOS/Android ones, which don't run on web.
 */
export function DatePickerButton({
  value,
  mode,
  onChange,
  minimumDate,
  maximumDate,
  accessibilityLabel,
  style,
  children,
}: DatePickerButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const open = () => {
    const input = inputRef.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      // Older browsers without showPicker(): focusing still lets the user type or pick.
      input.focus();
    }
  };

  const fmt = FORMAT[mode];

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [style, pressed && styles.pressed]}
      >
        {children}
      </Pressable>
      <input
        ref={inputRef}
        type={mode}
        tabIndex={-1}
        aria-hidden
        value={format(value, fmt)}
        min={mode === 'date' && minimumDate ? format(minimumDate, fmt) : undefined}
        max={mode === 'date' && maximumDate ? format(maximumDate, fmt) : undefined}
        onChange={(e) => {
          const next = applyInputValue(value, mode, e.target.value);
          if (!next) return;
          if (mode === 'date') {
            if (minimumDate && differenceInCalendarDays(next, minimumDate) < 0) return;
            if (maximumDate && differenceInCalendarDays(next, maximumDate) > 0) return;
          }
          onChange(next);
        }}
        style={hiddenInput}
      />
    </View>
  );
}

// Kept rendered (not display:none) so showPicker() can anchor to it.
const hiddenInput = {
  position: 'absolute',
  left: 0,
  bottom: 0,
  width: 1,
  height: 1,
  opacity: 0,
  border: 0,
  padding: 0,
  pointerEvents: 'none',
} as const;

const styles = StyleSheet.create({
  wrap: { position: 'relative' },
  pressed: { opacity: 0.8 },
});
