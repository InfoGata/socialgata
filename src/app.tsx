/**
 * The app itself. Loaded by main.tsx only once any pending data reset has run
 * -- see there for why this can't simply be the entry module.
 */
import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { store, persistor } from "./store/store";
import Router from "./router";
import "./i18n";
import { ThemeProvider } from "@infogata/shadcn-vite-theme-provider";
import { ExtensionProvider } from "./contexts/ExtensionContext";
import { PluginsProvider } from "./contexts/PluginsContext";
import { FavoritesRepoProvider } from "./sync/FavoritesRepoProvider";
import { FavoritesProvider } from "./sync/FavoritesContext";
import Analytics from "./components/Analytics";
import { Toaster } from "sonner";
import AppErrorBoundary from "./components/AppErrorBoundary";
import OtaUpdates from "./components/OtaUpdates";
import { setUpServiceWorker } from "./lib/service-worker";

setUpServiceWorker();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {/* Outermost on purpose: everything below can throw during first render,
        and the router's own error component only covers routes. */}
    <AppErrorBoundary>
      <Provider store={store}>
        <PersistGate loading={null} persistor={persistor}>
        {/* Inside PersistGate so it acts on the remembered choice rather than
            the default. */}
        <Analytics />
        <OtaUpdates />
        <ThemeProvider defaultTheme="system">
          {/* Above PluginsProvider on purpose: sonner only shows toasts raised
              after the Toaster mounts, and plugin loading can raise one before
              the router (and so the app shell) has rendered. */}
          <Toaster />
          {/* Outside PluginsProvider: the plugin context reads extension
              detection to re-register site redirects once the extension
              injects itself, which can happen after the first render. */}
          <ExtensionProvider>
            <PluginsProvider>
              <FavoritesRepoProvider>
                <FavoritesProvider>
                  <title>SocialGata</title>
                  <Router />
                </FavoritesProvider>
              </FavoritesRepoProvider>
            </PluginsProvider>
          </ExtensionProvider>
        </ThemeProvider>
      </PersistGate>
      </Provider>
    </AppErrorBoundary>
  </React.StrictMode>
);