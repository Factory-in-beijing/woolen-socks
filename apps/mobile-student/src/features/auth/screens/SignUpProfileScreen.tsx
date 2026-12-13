import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { startOver } from "@/navigation/startOver";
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
import { StepHeader } from "@/components/StepHeader";
import * as art from "../art/signUpProfile.art";
import { strings } from "../strings";

const s = strings.signUpProfile;

export function SignUpProfileScreen() {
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
    startOver(router, "/home-member");
  });

  if (!ready) return <Redirect href="/sign-up" />;
  return (
    <ScreenFrame background="#0E1C91">
      <SvgXml xml={art.art1} width={390} height={312} style={styles.artBox} />
      <StepHeader
        step={4}
        total={4}
        onBack={() => router.dismissTo("/sign-up-password")}
        backLabel="Previous step"
      />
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
          disabled={!profile.success}
          loading={register.pending}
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
