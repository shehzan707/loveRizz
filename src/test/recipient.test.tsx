import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { cover, schema } from "../lib/gifts";
import { RomanticGiftExperience } from "../components/romantic-gift";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it("keeps audio silent through errors, then plays continuously and respects video", async () => {
  vi.useFakeTimers();
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async function (
    this: HTMLMediaElement,
  ) {
    Object.defineProperty(this, "paused", { configurable: true, value: false });
    this.dispatchEvent(new Event("playing"));
  });
  const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    Object.defineProperty(this, "paused", { configurable: true, value: true });
    this.dispatchEvent(new Event("pause"));
  });
  const gift = schema.parse({
    music: "a".repeat(32),
    letter: "Line one\nLine two",
    video: "c".repeat(32),
    to: "Sam",
    from: "Jo",
    intro: "Hello",
    photos: [{ id: "f".repeat(32), caption: "Summer" }],
  });
  const unlock = vi.fn(async (pin: string) => {
    if (pin !== "0093") throw Error("Try again");
    return gift;
  });
  const { container } = render(
    <RomanticGiftExperience front={cover(gift)} id="test" unlock={unlock} />,
  );
  const audio = container.querySelector("audio")!;
  const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
  const advance = (ms: number) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  click("Open your gift");
  await advance(5000);
  click(/tap to unlock/);
  for (const d of "5678") click(d);
  await advance(5);
  expect(screen.getByRole("alert")).toHaveTextContent("Try again");
  expect(play).not.toHaveBeenCalled();
  expect(audio).not.toHaveAttribute("src");
  expect(screen.queryByText("Summer")).toBeNull();
  for (const d of "0093") click(d);
  await advance(10);
  expect(play).toHaveBeenCalledOnce();
  expect(audio.src).toContain("?gift=test");
  await advance(950);
  await advance(1500);
  expect(screen.getByAltText("Summer")).toHaveAttribute(
    "src",
    "/api/file/" + gift.photos[0]!.id + "?gift=test",
  );
  click("Open your letter");
  click("Show full letter");
  expect(container.querySelector(".letter")?.textContent).toContain(gift.letter);
  click(/One last thing/);
  expect(container.querySelector("audio")).toBe(audio);
  expect(play).toHaveBeenCalledOnce();
  const video = container.querySelector("video")!;
  fireEvent.play(video);
  expect(pause).toHaveBeenCalledOnce();
  fireEvent.pause(video);
  await advance(5);
  expect(play).toHaveBeenCalledTimes(2);
  click("Pause music");
  fireEvent.play(video);
  fireEvent.ended(video);
  expect(play).toHaveBeenCalledTimes(2);
  click(/Experience again/);
  expect(audio).not.toHaveAttribute("src");
});
