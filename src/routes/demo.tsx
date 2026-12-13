import { createFileRoute } from "@tanstack/react-router";
import { Demo } from "@/components/romantic-gift";
export const Route = createFileRoute("/demo")({
  head: () => ({
    meta: [{ title: "LoveRizz · demo" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Page,
});
function Page() {
  return <Demo />;
}
