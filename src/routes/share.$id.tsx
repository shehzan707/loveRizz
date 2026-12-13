import { createFileRoute } from "@tanstack/react-router";
import { Studio } from "@/components/studio";
export const Route = createFileRoute("/share/$id")({
  head: () => ({
    meta: [{ title: "LoveRizz · share" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Page,
});
function Page() {
  return <Studio page="share" id={Route.useParams().id} />;
}
