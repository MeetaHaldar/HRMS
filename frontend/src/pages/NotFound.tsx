import { Compass } from "lucide-react";
import { ButtonLink, EmptyState } from "../design-system";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <EmptyState
        icon={<Compass className="h-6 w-6" />}
        title="Page not found"
        description="The page you are looking for does not exist or has moved."
        action={<ButtonLink to="/app/dashboard">Go to dashboard</ButtonLink>}
      />
    </div>
  );
}
