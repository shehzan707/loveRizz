import { createFileRoute } from "@tanstack/react-router";
import { Studio } from "@/components/studio";
export const Route = createFileRoute("/create")({
  head: () => ({
    meta: [{ title: "LoveRizz · create" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Page,
});
function Page() {
  return <Studio page="create" />;
}
