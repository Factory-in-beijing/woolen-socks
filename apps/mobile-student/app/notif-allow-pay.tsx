import { NotifAllowScreen } from "@/features/account/screens/NotifAllowScreen";

// After a purchase the student continues into the course.
export default function NotifAllowPayRoute() {
  return <NotifAllowScreen continueTo="/my-course" />;
}
