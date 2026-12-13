import { createFileRoute } from "@tanstack/react-router";
import { Studio } from "@/components/studio";
export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "LoveRizz · admin" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Page,
});
function Page() {
  return <Studio page="admin" />;
}
