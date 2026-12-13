import { useState } from "react";
import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { font } from "@/theme/fonts";

type TextFieldProps = Omit<TextInputProps, "style" | "onFocus" | "onBlur"> & { label: string };

/** Labelled single-line input with the design's focus ring. */
export function TextField({ label, ...input }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, focused ? styles.boxFocused : styles.boxIdle]}>
        <TextInput
          {...input}
          accessibilityLabel={label}
          style={styles.input}
          placeholderTextColor="#A2A9C8"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontFamily: font.manrope[800], color: "#566086", fontSize: 12, letterSpacing: 0.3 },
  box: {
    flexDirection: "row",
    height: 60,
    paddingHorizontal: 16,
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
  },
  boxIdle: { borderWidth: 1, borderColor: "#DDE2F5" },
  boxFocused: {
    borderWidth: 1.5,
    borderColor: "#0E1C91",
    boxShadow: "0 0 0 4px rgba(14,28,145,0.08)",
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: 44,
    padding: 0,
    fontFamily: font.manrope[700],
    color: "#0A0E2E",
    fontSize: 17,
  },
});
