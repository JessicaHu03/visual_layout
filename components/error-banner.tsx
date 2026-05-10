import { AlertTriangle } from "lucide-react";
import type { AppError } from "@/lib/types";

type ErrorBannerProps = {
  error: AppError;
};

export function ErrorBanner({ error }: ErrorBannerProps) {
  return (
    <section className="error-banner" role="alert">
      <AlertTriangle aria-hidden="true" size={18} />
      <div>
        <strong>{error.code.replaceAll("_", " ")}</strong>
        <p>{error.message}</p>
        {error.detail ? <p className="muted">{error.detail}</p> : null}
      </div>
    </section>
  );
}
