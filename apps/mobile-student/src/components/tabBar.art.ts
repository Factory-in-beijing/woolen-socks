// Bottom tab bar icons (rendered by react-native-svg); the active tab's icon is drawn in the pill's dark colour.
export const tabIcons = {
  home: {
    active:
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0E1C91" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.500 12 3l9 7.500V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"></path></svg>',
    inactive:
      '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C3C8E8" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.500 12 3l9 7.500V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"></path></svg>',
  },
  course: {
    active:
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0E1C91" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"></rect><path d="M10 9.500v5l4.500-2.500z"></path></svg>',
    inactive:
      '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C3C8E8" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"></rect><path d="M10 9.500v5l4.500-2.500z"></path></svg>',
  },
  account: {
    active:
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0E1C91" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path></svg>',
    inactive:
      '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C3C8E8" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path></svg>',
  },
} as const;
