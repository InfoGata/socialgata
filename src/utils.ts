import semverGte from "semver/functions/gte";
import isElectron from "is-electron";
import { Capacitor } from "@capacitor/core";
import { hasExtension } from "@infogata/extension-components";

// Re-exported so the rest of the app keeps importing detection from one place.
// The shared version also honours `?noextension`, which makes the app behave as
// if the extension were not installed -- the only way to exercise that path in
// a browser that has it.
export { hasExtension };

export const hasAuthentication = async () => {
  const minVersion = "1.1.0";
  if (hasExtension() && window.InfoGata?.getVersion) {
    const version = await window.InfoGata.getVersion();
    return semverGte(version, minVersion);
  }
  return Capacitor.isNativePlatform();
};

export const isCorsDisabled = () => {
  return hasExtension() || isElectron() || Capacitor.isNativePlatform();
}
const EXTENSION_GITHUB_URL = "https://github.com/InfoGata/infogata-extension";
const EXTENSION_FIREFOX_ADDON_URL =
  "https://addons.mozilla.org/en-US/firefox/addon/infogata-extension/";

/**
 * Where to send users to install the extension: the Mozilla add-ons page on
 * Firefox (desktop and Android), the GitHub repo everywhere else. Firefox on
 * iOS ("FxiOS") can't install extensions, so it isn't matched.
 */
export const getExtensionInstallUrl = (): string =>
  typeof navigator !== "undefined" && /Firefox\//.test(navigator.userAgent)
    ? EXTENSION_FIREFOX_ADDON_URL
    : EXTENSION_GITHUB_URL;
