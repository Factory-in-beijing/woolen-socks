import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { SvgXml } from "react-native-svg";
import { RegistrationProfileSchema } from "@drivenet/schemas";
import { font } from "@/theme/fonts";
import { CtaButton } from "@/components/CtaButton";
import { TextField } from "@/components/TextField";
import { FormError } from "@/components/FormError";
import { signIn } from "@/services/session";
import { authFlow, updateFlow } from "../flow";
import { registerAccount } from "../hooks/requests";
import { useSubmit } from "../hooks/useSubmit";
import { ScreenFrame } from "@/components/ScreenFrame";
import * as art from "../art/signInProfile.art";
import { strings } from "../strings";

const s = strings.signInProfile;

export function SignInProfileScreen() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const profile = RegistrationProfileSchema.safeParse({ fullName, email });
  const [ready] = useState(() => authFlow.get()?.password !== undefined);

  const register = useSubmit(async (body: { fullName: string; email: string }, key) => {
    const flow = authFlow.get();
    if (!flow?.ticket || !flow.password) return;
    if (!flow.done) {
      await registerAccount({ ...body, ticket: flow.ticket, password: flow.password }, key);
      updateFlow({ done: true });
    }
    await signIn(flow.phone, flow.password);
    authFlow.set(null);
    router.replace("/home-member");
  });

  if (!ready) return <Redirect href="/sign-in" />;
  return (
    <ScreenFrame background="#0E1C91">
      <SvgXml xml={art.art1} width={390} height={312} style={styles.artBox} />
      <View style={styles.header}>
        <Pressable
          style={styles.link}
          onPress={() => router.push("/sign-up-password")}
          accessibilityRole="link"
          accessibilityLabel="Previous step"
        >
          <SvgXml xml={art.art2} width={20} height={20} />
        </Pressable>
        <View style={styles.step4Of4Box}>
          <View style={styles.box} />
          <View style={styles.box} />
          <View style={styles.box} />
          <View style={styles.box2} />
        </View>
        <View style={styles.box3} />
      </View>
      <View style={styles.section}>
        <View style={styles.box4}>
          <Text style={styles.title}>{s.almostDone}</Text>
          <Text style={styles.text}>{s.yourNameAndThe}</Text>
        </View>
        <TextField
          label={s.yourFirstAndLast}
          placeholder={s.ninoBeridze}
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
        />
        <TextField
          label={s.email}
          placeholder={s.emailExample}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
        <FormError message={register.error} />
      </View>
      <View style={styles.box9}>
        <CtaButton
          label={s.startLearning}
          disabled={!profile.success || register.pending}
          onPress={() => {
            if (profile.success) void register.submit(profile.data);
          }}
        />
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
  step4Of4Box: {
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
  box: {
    width: 8,
    height: 8,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 4,
  },
  box2: {
    width: 24,
    height: 8,
    backgroundColor: "#FFB200",
    borderRadius: 4,
  },
  box3: {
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
  box4: {
    flexDirection: "column",
    gap: 8,
  },
  title: {
    margin: 0,
    fontFamily: font.manrope[800],
    color: "#0a0e2e",
    fontSize: 26,
    letterSpacing: -0.9,
    lineHeight: 29.9,
  },
  text: {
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
});
