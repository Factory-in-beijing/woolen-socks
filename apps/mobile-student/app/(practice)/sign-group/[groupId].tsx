import { Redirect, useLocalSearchParams } from "expo-router";
import { SAMPLE_SIGN_GROUP_COUNT } from "@/data/signs/sampleSigns";
import { SignGroupScreen } from "@/features/practice/screens/SignGroupScreen";
import { parseSignGroupId } from "@/navigation/signRoutes";

export default function SignGroupRoute() {
  const params = useLocalSearchParams<{ groupId: string }>();
  const groupId = parseSignGroupId(params.groupId, SAMPLE_SIGN_GROUP_COUNT);
  if (groupId === null) return <Redirect href="/road-signs" />;
  // The key gives each group its own state when the navigator reuses the screen.
  return <SignGroupScreen key={groupId} groupId={groupId} />;
}
