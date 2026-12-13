import { StyleSheet, Text } from "react-native";
import { font } from "@/theme/fonts";

/** The line that says why a form could not be sent; announced to screen readers. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Text style={styles.text} accessibilityRole="alert">
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: font.manrope[700], color: "#C4262E", fontSize: 13, lineHeight: 18 },
});
