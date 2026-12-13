import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { font } from "@/theme/fonts";
import { formatLocal, localDigits } from "../domain/phone";

type PhoneFieldProps = {
  label: string;
  placeholder: string;
  /** The digits after +995. */
  value: string;
  onChange: (digits: string) => void;
};

/** The design's phone box: a fixed "GE +995" prefix and a number pad for the rest. */
export function PhoneField({ label, placeholder, value, onChange }: PhoneFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, focused ? styles.boxFocused : styles.boxIdle]}>
        <View style={styles.prefix}>
          <View style={styles.country}>
            <Text style={styles.countryText}>GE</Text>
          </View>
          <Text style={styles.code}>+995</Text>
        </View>
        <TextInput
          style={styles.input}
          accessibilityLabel={label}
          placeholder={placeholder}
          placeholderTextColor="#A2A9C8"
          value={formatLocal(value)}
          onChangeText={(text) => onChange(localDigits(text))}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="phone-pad"
          autoComplete="tel-national"
          textContentType="telephoneNumber"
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
    gap: 12,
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
  prefix: {
    flexDirection: "row",
    height: 28,
    paddingRight: 12,
    gap: 8,
    alignItems: "center",
    borderRightWidth: 1,
    borderRightColor: "#E2E6F6",
  },
  country: {
    height: 20,
    paddingHorizontal: 6,
    justifyContent: "center",
    backgroundColor: "#EEF1FF",
    borderRadius: 6,
  },
  countryText: { fontFamily: font.spaceGrotesk[700], color: "#0E1C91", fontSize: 11 },
  code: { fontFamily: font.spaceGrotesk[700], color: "#0A0E2E", fontSize: 16 },
  input: {
    flex: 1,
    minWidth: 0,
    height: 44,
    padding: 0,
    fontFamily: font.spaceGrotesk[700],
    color: "#0A0E2E",
    fontSize: 18,
    letterSpacing: 0.5,
  },
});
