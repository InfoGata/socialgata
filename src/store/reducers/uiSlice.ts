import { PayloadAction } from "@reduxjs/toolkit";

import { createSlice } from "@reduxjs/toolkit";

interface CloudSyncSettings {
  enabled: boolean;
  autoSync: boolean;
  syncIntervalSeconds: number;
  pluginId?: string;
}

/**
 * What to do with a post or community marked adult. Defaults to `warn`:
 * omitting them outright makes a feed look broken rather than filtered, and a
 * per-item reveal is a better answer than making someone flip a global switch
 * to see one thing.
 */
export type NsfwDisplay = "hide" | "warn" | "show";

export interface UiState {
  isNavigationMenuOpen: boolean;
  cloudSync: CloudSyncSettings;
  disableAutoUpdatePlugins: boolean;
  nsfwDisplay: NsfwDisplay;
  /** Analytics is opt-in: undefined means never asked. See lib/analytics. */
  shareAnalytics?: boolean;
  /**
   * Over-the-air updates from GitHub in the native app. Opt-in: they bypass the
   * store the app came from. See lib/ota-update.
   */
  otaUpdates?: boolean;
  /**
   * No longer written. It used to default to true and was persisted for
   * everyone, so a stored true was never a "yes"; a stored false is a "no" that
   * shouldn't be asked again.
   */
  analyticsEnabled?: boolean;
}

export const initialState: UiState = {
  isNavigationMenuOpen: false,
  cloudSync: {
    enabled: false,
    autoSync: true,
    syncIntervalSeconds: 30,
  },
  disableAutoUpdatePlugins: false,
  nsfwDisplay: "warn",
  // Spelled out so the persist whitelist can be checked against these keys.
  shareAnalytics: undefined,
  otaUpdates: undefined,
  analyticsEnabled: undefined,
}

export const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    setIsNavigationMenuOpen: (state, action: PayloadAction<boolean>) => {
      state.isNavigationMenuOpen = action.payload;
    },
    setCloudSyncEnabled: (state, action: PayloadAction<boolean>) => {
      state.cloudSync.enabled = action.payload;
    },
    setCloudSyncAutoSync: (state, action: PayloadAction<boolean>) => {
      state.cloudSync.autoSync = action.payload;
    },
    setCloudSyncInterval: (state, action: PayloadAction<number>) => {
      state.cloudSync.syncIntervalSeconds = action.payload;
    },
    setCloudSyncPluginProvider: (state, action: PayloadAction<{ pluginId: string }>) => {
      state.cloudSync.pluginId = action.payload.pluginId;
    },
    disconnectCloudSync: (state) => {
      state.cloudSync.enabled = false;
      state.cloudSync.pluginId = undefined;
    },
    setDisableAutoUpdatePlugins: (state, action: PayloadAction<boolean>) => {
      state.disableAutoUpdatePlugins = action.payload;
    },
    setNsfwDisplay: (state, action: PayloadAction<NsfwDisplay>) => {
      state.nsfwDisplay = action.payload;
    },
    setShareAnalytics: (state, action: PayloadAction<boolean>) => {
      state.shareAnalytics = action.payload;
    },
    setOtaUpdates: (state, action: PayloadAction<boolean>) => {
      state.otaUpdates = action.payload;
    }
  }
})

export const {
  setIsNavigationMenuOpen,
  setCloudSyncEnabled,
  setCloudSyncAutoSync,
  setCloudSyncInterval,
  setCloudSyncPluginProvider,
  disconnectCloudSync,
  setDisableAutoUpdatePlugins,
  setNsfwDisplay,
  setShareAnalytics,
  setOtaUpdates
} = uiSlice.actions;
export default uiSlice.reducer;