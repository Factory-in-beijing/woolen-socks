import { Redirect, useLocalSearchParams } from "expo-router";
import { SAMPLE_SIGN_GROUP_COUNT } from "@/data/signs/sampleSigns";
import { SignQuizScreen } from "@/features/practice/screens/SignQuizScreen";
import { parseSignGroupId } from "@/navigation/signRoutes";

export default function SignQuizRoute() {
  const params = useLocalSearchParams<{ groupId: string }>();
  const groupId = parseSignGroupId(params.groupId, SAMPLE_SIGN_GROUP_COUNT);
  if (groupId === null) return <Redirect href="/road-signs" />;
  // The key gives each group its own state when the navigator reuses the screen.
  return <SignQuizScreen key={groupId} groupId={groupId} />;
}
