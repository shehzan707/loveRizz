import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Builder } from "../components/builder";
import { schema } from "../lib/gifts";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("previews an edited draft, prevents invalid publishing and opens sharing for the resulting gift", async () => {
  const entry = {
    id: "a".repeat(32),
    status: "Draft" as const,
    gift: schema.parse({ occasion: "Birthday" }),
    created: 0,
    updated: 0,
    hasPin: false,
    opens: 0,
    liveTo: "",
  };
  const request = vi.fn(async (_url: string, options: RequestInit) => {
    const { gift } = JSON.parse(String(options.body));
    return Response.json({ ...entry, gift, status: "Published", liveTo: gift.to });
  });
  vi.stubGlobal("fetch", request);
  render(<Builder entry={entry} config={{ music: true, video: true, themes: [0], photos: 20 }} />);
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const input = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  click("9. Review");
  expect(screen.getByRole("button", { name: "Publish gift" })).toBeDisabled();
  click("2. Details");
  input("Recipient’s name", "Sam");
  input("Your name", "Jo");
  click("3. Words");
  input("Personal letter", "Our story");
  click("6. Passkey");
  input("New passkey", "0154");
  input("Confirm passkey", "0154");
  click("9. Review");
  click("Preview the full gift");
  expect(screen.getByRole("button", { name: "Open your gift" })).toHaveTextContent("For you, Sam");
  click("Mobile preview");
  click("Edit details");
  click("Publish gift");
  expect(await screen.findByText("Your surprise is ready!", {}, { timeout: 4500 })).toBeVisible();
  const link = screen.getByLabelText("Gift link") as HTMLInputElement;
  expect(link.value).toBe(location.origin + "/gift/" + entry.id);
  expect(request.mock.calls.at(-1)?.[0]).toBe("/api/publish/" + entry.id);
  expect(await screen.findByAltText("Scan for your surprise")).toHaveAttribute(
    "src",
    expect.stringContaining("data:image/svg+xml"),
  );
}, 10000);
