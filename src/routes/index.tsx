import { createFileRoute } from "@tanstack/react-router";
import { Home } from "@/components/home";
export const Route = createFileRoute("/")({
  component: Home,
  head: () => ({ meta: [{ title: "LoveRizz · Personalized digital gifts" }] }),
});
