import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { SvgXml } from "react-native-svg";
import { CODE_LENGTH } from "@drivenet/schemas";
import { font } from "@/theme/fonts";
import { ScreenFrame } from "@/components/ScreenFrame";
import { FormError } from "@/components/FormError";
import { CodeField } from "../components/CodeField";
import { formatE164 } from "../domain/phone";
import { authFlow, updateFlow } from "../flow";
import { sendCode, verifyCode } from "../hooks/requests";
import { useCountdown } from "../hooks/useCountdown";
import { useSubmit } from "../hooks/useSubmit";
import * as art from "../art/otpCode.art";
import { strings } from "../strings";

const s = strings.otpCode;

/** Where the code screen sits in its flow: the back target, the next screen and the step dots. */
interface OtpCodeScreenProps {
  backTo: string;
  continueTo: string;
  /** Total steps of the flow; the code is always step 2. */
  stepCount: number;
}

/** Step 1 is done, step 2 (this screen) is the active bar, later steps are still to do. */
function stepStyle(index: number) {
  if (index === 0) return styles.stepDone;
  return index === 1 ? styles.stepActive : styles.stepTodo;
}

/** The one-time-code screen shared by sign-up, log-in and password reset. */
export function OtpCodeScreen({ backTo, continueTo, stepCount }: OtpCodeScreenProps) {
  const router = useRouter();
  const flow = authFlow.use();
  const [code, setCode] = useState("");
  /** Set when the number cannot go on: already registered (sign-up) or unknown (reset). */
  const [deadEnd, setDeadEnd] = useState(false);
  const secondsLeft = useCountdown(flow?.resendAt ?? 0);

  const verify = useSubmit(async (entered: string, key) => {
    const current = authFlow.get();
    if (!current) return;
    const { accountExists, ticket } = await verifyCode(
      current.phone,
      current.purpose,
      entered,
      key,
    );
    if (accountExists === (current.purpose === "signup")) return setDeadEnd(true);
    if (ticket) updateFlow({ ticket });
    router.push(continueTo);
  });
  const resend = useSubmit(async (_: number, key) => {
    const current = authFlow.get();
    if (!current) return;
    const sent = await sendCode(current.phone, current.purpose, key);
    setCode("");
    verify.clearError();
    updateFlow({ resendAt: Date.now() + sent.resendAfterSeconds * 1000 });
  });

  if (!flow) return <Redirect href={backTo} />;
  const ready = code.length === CODE_LENGTH && !verify.pending && !deadEnd;
  const signingUp = flow.purpose === "signup";
  return (
    <ScreenFrame background="#0E1C91">
      <SvgXml xml={art.art1} width={390} height={312} style={styles.artBox} />
      <View style={styles.header}>
        <Pressable
          style={styles.link}
          onPress={() => router.push(backTo)}
          accessibilityRole="link"
          accessibilityLabel="Previous step"
        >
          <SvgXml xml={art.art2} width={20} height={20} />
        </Pressable>
        <View style={styles.steps}>
          {Array.from({ length: stepCount }, (_, i) => (
            <View key={i} style={stepStyle(i)} />
          ))}
        </View>
        <View style={styles.box4} />
      </View>
      <View style={styles.section}>
        <View style={styles.box5}>
          <Text style={styles.title}>{s.enterTheCode}</Text>
          <Text style={styles.text3}>
            {s.sentTo} <Text style={styles.text}>{formatE164(flow.phone)}</Text> {s.text}{" "}
            <Text style={styles.text2} onPress={() => router.push(backTo)}>
              {s.change}
            </Text>
          </Text>
        </View>
        <CodeField label={s.code} value={code} onChange={setCode} />
        <View style={styles.box7}>
          <SvgXml xml={art.art3} width={14} height={14} />
          {secondsLeft > 0 ? (
            <>
              <Text style={styles.label2}>{s.resendIn}</Text>
              <Text style={styles.text4}>
                {`${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`}
              </Text>
            </>
          ) : (
            <Text
              style={styles.text2}
              onPress={() => void resend.submit(flow.resendAt)}
              accessibilityRole="button"
            >
              {s.resend}
            </Text>
          )}
        </View>
        {deadEnd ? (
          <View style={styles.box5}>
            <FormError
              message={signingUp ? strings.errors.alreadyRegistered : strings.errors.noAccount}
            />
            <Text
              style={styles.text2}
              onPress={() => router.replace(signingUp ? "/log-in" : "/sign-in")}
              accessibilityRole="link"
            >
              {signingUp ? strings.signIn.logIn : strings.logIn.createOne}
            </Text>
          </View>
        ) : null}
        <FormError message={verify.error ?? resend.error} />
      </View>
      <View style={styles.box8}>
        <Pressable
          style={[styles.link2, !ready && styles.linkDisabled]}
          onPress={() => void verify.submit(code)}
          disabled={!ready}
          accessibilityRole="button"
        >
          <Text style={styles.label3}>{s.verify}</Text>
          <View style={styles.box9}>
            <SvgXml xml={art.art4} width={18} height={18} />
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
  header: {
    flexDirection: "row",
    position: "absolute",
    left: 20,
    top: 54,
    width: 350,
    height: 44,
    justifyContent: "space-between",
    alignItems: "center",
  },
  link: {
    flexDirection: "row",
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.26)",
    borderRadius: 22,
  },
  steps: {
    flexDirection: "row",
    height: 28,
    paddingTop: 0,
    paddingRight: 10,
    paddingBottom: 0,
    paddingLeft: 10,
    gap: 6,
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 14,
  },
  stepDone: {
    width: 8,
    height: 8,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 4,
  },
  stepActive: {
    width: 24,
    height: 8,
    backgroundColor: "#FFB200",
    borderRadius: 4,
  },
  stepTodo: {
    width: 8,
    height: 8,
    backgroundColor: "rgba(255,255,255,0.3)",
    borderRadius: 4,
  },
  box4: {
    width: 44,
    height: 44,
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
  box5: {
    flexDirection: "column",
    gap: 8,
  },
  title: {
    margin: 0,
    fontFamily: font.manrope[800],
    color: "#0A0E2E",
    fontSize: 26,
    letterSpacing: -0.9,
    lineHeight: 29.9,
  },
  text: {
    fontFamily: font.spaceGrotesk[700],
    color: "#0A0E2E",
  },
  text2: {
    fontFamily: font.manrope[800],
    color: "#0E1C91",
  },
  text3: {
    fontFamily: font.manrope[600],
    color: "#6B7396",
    fontSize: 14,
    lineHeight: 20.3,
  },
  box7: {
    flexDirection: "row",
    height: 32,
    paddingTop: 0,
    paddingRight: 12,
    paddingBottom: 0,
    paddingLeft: 12,
    gap: 8,
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "#F3F5FC",
    borderRadius: 16,
  },
  label2: {
    fontFamily: font.manrope[700],
    color: "#6B7396",
    fontSize: 13,
  },
  text4: {
    fontFamily: font.spaceGrotesk[700],
    color: "#0A0E2E",
    fontSize: 13,
  },
  box8: {
    flexDirection: "column",
    position: "absolute",
    left: 20,
    bottom: 24,
    width: 350,
    gap: 16,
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
  box9: {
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
