import { useDisclosure } from "@/hooks/useDisclosure";
import { useProfile } from "./useProfile";

/** Edit profile: the "delete account" confirmation sheet. */
export function useEditProfileViewModel() {
  const confirmDelete = useDisclosure();
  return {
    ...useProfile(),
    delShow: confirmDelete.open ? ("flex" as const) : ("none" as const),
    openDel: confirmDelete.show,
    closeDel: confirmDelete.hide,
  };
}
