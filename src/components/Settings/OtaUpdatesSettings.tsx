import { useTranslation } from "react-i18next";
import { Download } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { Button } from "@/components/ui/button";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setOtaUpdates } from "@/store/reducers/uiSlice";

/** Off until turned on. See lib/ota-update. */
const OtaUpdatesSettings: React.FC = () => {
  const dispatch = useAppDispatch();
  const otaUpdates = useAppSelector((state) => state.ui.otaUpdates === true);
  const { t } = useTranslation("otaUpdates");

  // The website and the desktop app don't update this way.
  if (!Capacitor.isNativePlatform()) return null;

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-4 flex items-center gap-2">
        <Download className="h-5 w-5" />
        <h2 className="text-xl font-semibold">{t("title")}</h2>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">
          {t("description")}
        </p>
        <Button
          variant={otaUpdates ? "default" : "outline"}
          size="sm"
          onClick={() => dispatch(setOtaUpdates(!otaUpdates))}
        >
          {otaUpdates ? t("enabled") : t("disabled")}
        </Button>
      </div>
    </div>
  );
};

export default OtaUpdatesSettings;
