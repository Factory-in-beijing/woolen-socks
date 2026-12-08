import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import type { ScreenState } from "@drivenet/api-client";
import { messages } from "@drivenet/i18n";
import { font } from "@/theme/fonts";

type ScreenStateViewProps<T> = {
  state: ScreenState<T>;
  /** Rendered only in the `ready` state, with the data narrowed to `T`. */
  children: (data: T) => ReactNode;
  /** Shown when there is nothing to list; defaults to the shared catalog text. */
  empty?: ReactNode;
  onRetry?: () => void;
};

/**
 * The one place that turns a server-backed screen state into UI (the React Native twin of the web ScreenStateView).
 * The switch is exhaustive, so a new state cannot be forgotten. Texts come from the shared catalog by error `code`,
 * never from the server, and the traceId is shown so support can find the whole request path.
 */
export function ScreenStateView<T>({ state, children, empty, onRetry }: ScreenStateViewProps<T>) {
  switch (state.status) {
    case "loading":
      return (
        <View
          style={styles.box}
          accessibilityRole="progressbar"
          accessibilityLabel={messages.screen.loading}
        >
          <ActivityIndicator color="#0E1C91" />
        </View>
      );
    case "empty":
      return (
        <View style={styles.box}>
          {empty ?? <Text style={styles.text}>{messages.screen.empty}</Text>}
        </View>
      );
    case "error": {
      const { code, traceId, retryable } = state.error.problem;
      return (
        <View style={styles.box} accessibilityRole="alert">
          <Text style={styles.text}>{messages.errors[code]}</Text>
          <Text style={styles.trace}>
            {messages.screen.errorCode}: {traceId}
          </Text>
          {retryable && onRetry ? (
            <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
              <Text style={styles.retryLabel}>{messages.screen.retry}</Text>
            </Pressable>
          ) : null}
        </View>
      );
    }
    case "ready":
      return <>{children(state.data)}</>;
  }
}

const styles = StyleSheet.create({
  box: { padding: 24, alignItems: "center", justifyContent: "center", gap: 8 },
  text: { fontFamily: font.manrope[700], color: "#0A0E2E", fontSize: 15, textAlign: "center" },
  trace: { fontFamily: font.manrope[600], color: "#8A93B8", fontSize: 12, textAlign: "center" },
  retry: {
    marginTop: 8,
    height: 44,
    paddingHorizontal: 24,
    borderRadius: 22,
    justifyContent: "center",
    backgroundColor: "#FFB200",
  },
  retryLabel: { fontFamily: font.manrope[800], color: "#0A0E2E", fontSize: 14 },
});
