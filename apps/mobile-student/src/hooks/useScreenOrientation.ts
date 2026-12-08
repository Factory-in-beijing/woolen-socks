import { useEffect } from "react";
import * as ScreenOrientation from "expo-screen-orientation";

/**
 * Locks the device to landscape while the screen is mounted and back to portrait when it unmounts.
 * The app is portrait-only (app.json); only the full-screen video is a landscape screen.
 *
 * A failed lock (for example a desktop browser, which cannot rotate) is not worth interrupting the student:
 * the screen is still usable, just scaled to the current window.
 */
export function useLandscapeLock() {
  useEffect(() => {
    const lock = (orientation: ScreenOrientation.OrientationLock) =>
      ScreenOrientation.lockAsync(orientation).catch(() => undefined);
    void lock(ScreenOrientation.OrientationLock.LANDSCAPE);
    return () => {
      void lock(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    };
  }, []);
}
