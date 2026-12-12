// Per-list icons of the Mistakes and Saved empty states (rendered by react-native-svg).
export const reviewEmptyArt = {
  mistakes: {
    art2: '<svg width="100" height="100" viewBox="0 0 40 40"><path d="M20 3 6 8.500v10c0 9 6 15 14 18.500 8-3.500 14-9.500 14-18.500v-10z" fill="#0E1C91"></path><path d="M20 3v34c8-3.500 14-9.500 14-18.500v-10z" fill="#3A4BD6"></path><path d="m13.500 20 4.500 4.500 8.500-9" fill="none" stroke="#FFB200" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"></path></svg>',
    art5: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0A0E2E" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"></path></svg>',
  },
  saved: {
    art2: '<svg width="100" height="100" viewBox="0 0 40 40"><path d="M6 6a3 3 0 0 1 3-3h24v29H9a3 3 0 0 0-3 3z" fill="#0E1C91"></path><path d="M6 35a3 3 0 0 1 3-3h24v5H9a3 3 0 0 1-3-2z" fill="#DCE2FB"></path><path d="M24 3h6v13l-3-2.500-3 2.500z" fill="#FFB200"></path><rect x="11" y="10" width="9" height="3" rx="1.500" fill="#3A4BD6"></rect></svg>',
    art5: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFB200" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"></path></svg>',
  },
} as const;
