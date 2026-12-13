import { StyleSheet, Text, TextInput, View } from "react-native";
import { CODE_LENGTH } from "@drivenet/schemas";
import { font } from "@/theme/fonts";

type CodeFieldProps = { label: string; value: string; onChange: (code: string) => void };

/** Six boxes showing one real input, so SMS autofill and paste work. */
export function CodeField({ label, value, onChange }: CodeFieldProps) {
  return (
    <View style={styles.row}>
      {Array.from({ length: CODE_LENGTH }, (_, i) => (
        <View key={i} style={[styles.box, i === value.length ? styles.boxNext : styles.boxIdle]}>
          <Text style={styles.digit}>{value[i] ?? ""}</Text>
        </View>
      ))}
      <TextInput
        style={styles.input}
        accessibilityLabel={label}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, "").slice(0, CODE_LENGTH))}
        keyboardType="number-pad"
        autoComplete="sms-otp"
        textContentType="oneTimeCode"
        caretHidden
        autoFocus
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  box: {
    flex: 1,
    minWidth: 0,
    height: 60,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
  },
  boxIdle: { borderWidth: 1, borderColor: "#DDE2F5" },
  boxNext: { borderWidth: 1.5, borderColor: "#0E1C91" },
  digit: { fontFamily: font.spaceGrotesk[700], color: "#0A0E2E", fontSize: 24 },
  input: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%", opacity: 0 },
});
