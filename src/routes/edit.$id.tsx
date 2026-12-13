import { createFileRoute } from "@tanstack/react-router";
import { Studio } from "@/components/studio";
export const Route = createFileRoute("/edit/$id")({
  head: () => ({
    meta: [{ title: "LoveRizz · edit" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Page,
});
function Page() {
  return <Studio page="edit" id={Route.useParams().id} />;
}
