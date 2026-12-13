import { createFileRoute } from "@tanstack/react-router";
import { Studio } from "@/components/studio";
export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [{ title: "LoveRizz · dashboard" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Page,
});
function Page() {
  return <Studio page="dashboard" />;
}
