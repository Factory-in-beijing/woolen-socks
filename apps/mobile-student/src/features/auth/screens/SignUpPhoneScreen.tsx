import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useState } from "react";
import { useRouter } from "expo-router";
import { SvgXml } from "react-native-svg";
import { font } from "@/theme/fonts";
import { ScreenFrame } from "@/components/ScreenFrame";
import { StepHeader } from "@/components/StepHeader";
import { FormError } from "@/components/FormError";
import { PhoneField } from "../components/PhoneField";
import { isCompletePhone } from "../domain/phone";
import { useStartFlow } from "../hooks/useStartFlow";
import * as art from "../art/signUpPhone.art";
import { strings } from "../strings";

const s = strings.signUpPhone;

export function SignUpPhoneScreen() {
  const router = useRouter();
  const [digits, setDigits] = useState("");
  const start = useStartFlow("signup", "/sign-up-code");
  const ready = isCompletePhone(digits) && !start.pending;
  return (
    <ScreenFrame background="#0E1C91">
      <SvgXml xml={art.art1} width={390} height={312} style={styles.artBox} />
      <StepHeader
        step={1}
        total={4}
        onBack={() => router.dismissTo("/home")}
        backLabel="Back to Home"
      />
      <View style={styles.section}>
        <View style={styles.box4}>
          <Text style={styles.title}>
            {s.createYour} <Text style={styles.text}>{s.account}</Text>
          </Text>
          <Text style={styles.text2}>{s.wellTextYouA}</Text>
        </View>
        <PhoneField
          label={s.phoneNumber}
          placeholder={s.n555123456}
          value={digits}
          onChange={setDigits}
        />
        <FormError message={start.error} />
      </View>
      <View style={styles.box9}>
        <Text style={styles.text6}>
          {s.alreadyHaveAnAccount}{" "}
          <Text style={styles.text5} onPress={() => router.dismissTo("/log-in")}>
            {s.logIn}
          </Text>
        </Text>
        <Text style={styles.text7}>
          {s.byContinuingYouAgree}{" "}
          <Text style={styles.text5} onPress={() => router.push("/sign-up-terms")}>
            {s.terms}
          </Text>{" "}
          {s.and}{" "}
          <Text style={styles.text5} onPress={() => router.push("/sign-up-terms")}>
            {s.privacyPolicy}
          </Text>
          {s.text}
        </Text>
        <Pressable
          style={[styles.link2, !ready && !start.pending && styles.linkDisabled]}
          onPress={() => void start.submit(digits)}
          disabled={!ready}
          accessibilityRole="button"
        >
          <Text style={styles.label3}>{s.sendCode}</Text>
          <View style={styles.box10}>
            {start.pending ? (
              <ActivityIndicator size="small" color="#FFB200" />
            ) : (
              <SvgXml xml={art.art3} width={18} height={18} />
            )}
          </View>
        </Pressable>
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  artBox: {
    position: "absolute",
    left: 0,
    top: 0,
  },
  section: {
    flexDirection: "column",
    position: "absolute",
    left: 0,
    top: 272,
    width: 390,
    height: 572,
    paddingTop: 28,
    paddingRight: 20,
    paddingBottom: 0,
    paddingLeft: 20,
    gap: 24,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    borderBottomRightRadius: 0,
    borderBottomLeftRadius: 0,
    boxShadow: "0 -12px 30px rgba(5,10,60,0.25)",
  },
  box4: {
    flexDirection: "column",
    gap: 8,
  },
  text: {
    color: "#0E1C91",
  },
  title: {
    margin: 0,
    fontFamily: font.manrope[800],
    color: "#0A0E2E",
    fontSize: 26,
    letterSpacing: -0.9,
    lineHeight: 29.9,
  },
  text2: {
    fontFamily: font.manrope[600],
    color: "#6B7396",
    fontSize: 14,
    lineHeight: 20.3,
  },
  box9: {
    flexDirection: "column",
    position: "absolute",
    left: 20,
    bottom: 24,
    width: 350,
    gap: 16,
  },
  text5: {
    fontFamily: font.manrope[800],
    color: "#0E1C91",
  },
  text6: {
    fontFamily: font.manrope[600],
    color: "#566086",
    fontSize: 13,
    lineHeight: 18.85,
    textAlign: "center",
  },
  text7: {
    fontFamily: font.manrope[600],
    color: "#8A93B8",
    fontSize: 12,
    lineHeight: 17.4,
    textAlign: "center",
  },
  link2: {
    flexDirection: "row",
    height: 60,
    paddingTop: 0,
    paddingRight: 8,
    paddingBottom: 0,
    paddingLeft: 24,
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFB200",
    borderRadius: 30,
    boxShadow: "0 14px 30px -12px rgba(176,122,0,0.6)",
  },
  label3: {
    fontFamily: font.manrope[800],
    color: "#0A0E2E",
    fontSize: 16,
  },
  box10: {
    flexDirection: "row",
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0A0E2E",
    borderRadius: 22,
  },
  linkDisabled: {
    opacity: 0.5,
  },
});
