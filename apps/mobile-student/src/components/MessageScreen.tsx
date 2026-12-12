import { StyleSheet, Text, View } from "react-native";
import { ScreenFrame } from "@/components/ScreenFrame";
import { CtaButton } from "@/components/CtaButton";
import { font } from "@/theme/fonts";

type MessageScreenProps = {
  title: string;
  /** Optional second line, e.g. the error code the student can quote to support. */
  detail?: string;
  action?: { label: string; onPress: () => void };
};

/** A full-screen message with one optional action: the crash screen, "not found" and similar dead ends. */
export function MessageScreen({ title, detail, action }: MessageScreenProps) {
  return (
    <ScreenFrame background="#F6F7FD">
      <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
        {action ? (
          <View style={styles.action}>
            <CtaButton label={action.label} onPress={action.onPress} />
          </View>
        ) : null}
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, paddingHorizontal: 20, justifyContent: "center", gap: 12 },
  title: { fontFamily: font.manrope[800], color: "#0A0E2E", fontSize: 24, textAlign: "center" },
  detail: { fontFamily: font.manrope[600], color: "#6B7396", fontSize: 14, textAlign: "center" },
  action: { marginTop: 12 },
});
