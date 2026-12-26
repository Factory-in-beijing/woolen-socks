import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { apiFailure } from "@/services/apiFailure";
import { displayPhone, initials } from "../domain/profileView";

/** The signed-in student's own name and number, from the server (one cached read for every screen that shows them). */
export function useProfile() {
  const { data } = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const { data: profile, error, response } = await api.GET("/v1/me");
      if (!profile) throw apiFailure(error, response.status);
      return profile;
    },
  });
  // While it loads (or if it cannot), the screen shows empty fields rather than somebody else's details.
  return {
    fullName: data?.fullName ?? "",
    phone: data ? displayPhone(data.phone) : "",
    initials: data ? initials(data.fullName) : "",
  };
}
