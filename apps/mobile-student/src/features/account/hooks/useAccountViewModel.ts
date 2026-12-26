import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { sampleLicenceCategories } from "@/data/practice/sampleTickets";
import { sampleModules } from "@/data/course/sampleCourse";
import { sampleProgress } from "@/data/course/sampleProgress";
import { at } from "@/lib/collections";
import { setLicenceCategory, useLicenceCategory } from "@/state/licenceCategory";
import { setReminders, useReminders } from "@/state/reminders";
import { useDisclosure } from "@/hooks/useDisclosure";
import { signOut } from "@/services/session";
import { daysSummary, pad2 } from "@/lib/reminders";
import { useProfile } from "./useProfile";
import { strings } from "../strings";

/** How long the "Tap again to log out" confirmation stays before it resets. */
const LOGOUT_CONFIRM_MS = 4000;
/** Circumference of the progress ring (r = 31) in px. */
const RING_CIRCUMFERENCE = 194.8;

export function useAccountViewModel() {
  const profile = useProfile();
  const category = useLicenceCategory();
  const reminders = useReminders();
  const categorySheet = useDisclosure();
  const serverData = useQueryClient();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const { completedModules, videosWatchedInModule } = sampleProgress;
  const total = sampleModules.reduce((sum, m) => sum + m.lessons.length, 0);
  const watched =
    sampleModules.slice(0, completedModules).reduce((sum, m) => sum + m.lessons.length, 0) +
    videosWatchedInModule;
  const currentLesson = at(at(sampleModules, completedModules).lessons, videosWatchedInModule);

  return {
    ...profile,
    remindDays: reminders.on ? daysSummary(reminders.days) : strings.account.remindersOff,
    remindTime: reminders.on ? `${pad2(reminders.hour)}:${pad2(reminders.minute)}` : "",
    pct: `${Math.round((watched / total) * 100)}%`,
    ringDash: ((watched / total) * RING_CIRCUMFERENCE).toFixed(1),
    watched: String(watched),
    total: String(total),
    mods: String(completedModules),
    mNum: String(completedModules + 1),
    lesson: currentLesson.title,
    remindOn: reminders.on,
    remindTrack: reminders.on ? "#12A06A" : "#D7DBEC",
    remindJustify: reminders.on ? ("flex-end" as const) : ("flex-start" as const),
    remindToggle: () => setReminders({ ...reminders, on: !reminders.on }),
    confirm: confirmLogout,
    notConfirm: !confirmLogout,
    logout: () => {
      setConfirmLogout(true);
      timer.current = setTimeout(() => setConfirmLogout(false), LOGOUT_CONFIRM_MS);
    },
    cancelLogout: () => setConfirmLogout(false),
    /** The second tap: the next person to use this phone must find nothing of this student's. */
    endSession: async () => {
      await signOut();
      serverData.clear();
    },
    catCode: at(sampleLicenceCategories, category).code,
    catOpen: categorySheet.open,
    openCat: categorySheet.show,
    closeSheet: categorySheet.hide,
    cats: sampleLicenceCategories.map((c, k) => {
      const on = k === category;
      return {
        code: c.code,
        name: c.name,
        n: c.tickets.toLocaleString("en-US"),
        bg: on ? "#FFFFFF" : "#F4F6FC",
        border: { borderWidth: 2, borderColor: on ? "#0E1C91" : "transparent" },
        shadow: on ? "0 10px 24px rgba(14,28,145,0.16)" : undefined,
        check: on ? ("flex" as const) : ("none" as const),
        pick: () => {
          setLicenceCategory(k);
          categorySheet.hide();
        },
      };
    }),
  };
}
