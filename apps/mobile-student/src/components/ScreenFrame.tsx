import { useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from "react-native";

/** Design artboard size (portrait phone). Landscape screens pass their own size. */
const DESIGN_WIDTH = 390;
const DESIGN_HEIGHT = 844;

type ScreenFrameProps = {
  /** Page background; also fills any space around the frame on devices with another aspect ratio. */
  background: string;
  width?: number;
  height?: number;
  children: ReactNode;
};

type Area = { width: number; height: number };

/**
 * Lays a screen out on the design's fixed artboard and scales it to fit the space that is actually available.
 * On a 390x844 screen it is pixel-exact; on other sizes proportions are preserved.
 *
 * The available space is measured, not taken from the window size, so it shrinks with the on-screen keyboard
 * (the whole screen scales down above it instead of the keyboard covering the fields or the top being cut off).
 */
export function ScreenFrame({
  background,
  width = DESIGN_WIDTH,
  height = DESIGN_HEIGHT,
  children,
}: ScreenFrameProps) {
  const window = useWindowDimensions();
  // Until the first layout pass reports the real area, the window is the best estimate.
  const [measured, setMeasured] = useState<Area | null>(null);
  const area = measured ?? window;
  const scale = Math.min(area.width / width, area.height / height);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;
    setMeasured((current) =>
      current?.width === w && current.height === h ? current : { width: w, height: h },
    );
  };

  return (
    <View style={[styles.outer, { backgroundColor: background }]}>
      <KeyboardAvoidingView behavior="padding" style={styles.outer}>
        <View style={styles.stage} onLayout={onLayout}>
          <View style={{ width, height, transform: [{ scale }] }}>{children}</View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1 },
  stage: { flex: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" },
});
