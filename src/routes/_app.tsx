import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppLayout } from "~/components/AppLayout";
import { requireAuth } from "~/lib/auth-guard";

export const Route = createFileRoute("/_app")({
  beforeLoad: async () => {
    const user = await requireAuth();
    return { user };
  },
  component: AppRoute,
});

function AppRoute() {
  const { user } = Route.useRouteContext();

  return (
    <AppLayout user={user}>
      <Outlet />
    </AppLayout>
  );
}
