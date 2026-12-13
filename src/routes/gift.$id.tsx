import { createFileRoute } from "@tanstack/react-router";
import { Recipient } from "@/components/romantic-gift";
export const Route = createFileRoute("/gift/$id")({
  head: () => ({
    meta: [{ title: "A surprise for you" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Page,
});
function Page() {
  return <Recipient id={Route.useParams().id} />;
}
