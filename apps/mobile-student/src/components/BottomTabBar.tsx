import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SvgXml } from "react-native-svg";
import { TAB_ROUTES, type AccountState, type TabKey } from "@/navigation/accountState";
import { font } from "@/theme/fonts";
import { tabIcons } from "./tabBar.art";

const TABS: readonly { key: TabKey; label: string }[] = [
  { key: "home", label: "Home" },
  { key: "course", label: "My course" },
  { key: "account", label: "Account" },
];

type BottomTabBarProps = {
  active: TabKey;
  state: AccountState;
  /** Fade the scrolling content out behind the bar (the list screens do, the home screens do not). */
  fade?: boolean;
};

/** The floating dark tab bar at the bottom of the main screens: the active tab is a white pill with its name. */
export function BottomTabBar({ active, state, fade = false }: BottomTabBarProps) {
  const router = useRouter();
  const routes = TAB_ROUTES[state];
  return (
    <>
      {fade ? <View style={styles.fade} /> : null}
      <View style={styles.bar}>
        {TABS.map(({ key, label }) =>
          key === active ? (
            <Pressable
              key={key}
              style={styles.pill}
              onPress={() => router.dismissTo(routes[key])}
              accessibilityRole="link"
            >
              <SvgXml xml={tabIcons[key].active} width={20} height={20} />
              <Text style={styles.pillLabel}>{label}</Text>
            </Pressable>
          ) : (
            <Pressable
              key={key}
              style={styles.tab}
              onPress={() => router.dismissTo(routes[key])}
              accessibilityRole="link"
              accessibilityLabel={label}
            >
              <SvgXml xml={tabIcons[key].inactive} width={22} height={22} />
            </Pressable>
          ),
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fade: {
    position: "absolute",
    top: 722,
    right: 0,
    left: 0,
    height: 22,
    backgroundImage: "linear-gradient(180deg, rgba(246,247,253,0), #F6F7FD)",
  },
  bar: {
    flexDirection: "row",
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 24,
    height: 60,
    paddingHorizontal: 6,
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#0A0E2E",
    borderRadius: 30,
    boxShadow: "0 14px 34px rgba(10,14,46,0.3)",
  },
  tab: {
    flexDirection: "row",
    width: 86,
    height: 48,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 24,
  },
  pill: {
    flexDirection: "row",
    height: 48,
    paddingLeft: 16,
    paddingRight: 20,
    gap: 8,
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
  },
  pillLabel: { fontFamily: font.manrope[800], color: "#0A0E2E", fontSize: 14 },
});
