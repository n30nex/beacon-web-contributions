import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PictureText } from "../../src/components/PictureText";
import { setAutoPictures } from "../../src/hooks/useAutoPictures";
import { coffee3, coffee4 } from "../fixtures/mcoimg";

function picture(message: string) {
  return <PictureText text={message}>{message}</PictureText>;
}

function fakeGrid() {
  const putImageData = vi.fn();
  const context = {
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData,
  } as unknown as CanvasRenderingContext2D;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context);
  return putImageData;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("PictureText", () => {
  it("paints only on request and resets an open row when the message changes", async () => {
    const paint = fakeGrid();
    const { rerender } = render(picture(coffee3));
    const open = await screen.findByRole("button", { name: /View image/ });
    expect(paint).not.toHaveBeenCalled();
    fireEvent.click(open);
    expect(screen.getByRole("img")).toHaveAttribute("width", "16");
    expect(paint).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: /Hide image/ }));
    expect(screen.queryByRole("img")).toBeNull();
    fireEvent.click(open);
    rerender(picture(coffee4));
    expect(await screen.findByRole("button", { name: /View image.*im4/ })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("honors automatic display, later preference changes and a manual collapse", async () => {
    fakeGrid();
    setAutoPictures(true);
    render(picture(coffee3));
    expect(await screen.findByRole("img")).toBeInTheDocument();
    act(() => setAutoPictures(false));
    expect(screen.queryByRole("img")).toBeNull();
    act(() => setAutoPictures(true));
    fireEvent.click(screen.getByRole("button", { name: /Hide image/ }));
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("waits for visibility and releases the canvas when the row leaves the viewport", async () => {
    const draw = fakeGrid();
    let visible: (active: boolean) => void = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal("IntersectionObserver", class {
      constructor(change: (entries: { isIntersecting: boolean }[]) => void) {
        visible = (active) => change([{ isIntersecting: active }]);
      }
      observe() {}
      disconnect = disconnect;
    });
    setAutoPictures(true);
    const { unmount } = render(picture(coffee3));
    expect(draw).not.toHaveBeenCalled();
    act(() => visible(true));
    await screen.findByRole("img");
    act(() => visible(false));
    expect(screen.queryByRole("img")).toBeNull();
    act(() => visible(true));
    expect(draw).toHaveBeenCalledTimes(2);
    unmount();
    expect(disconnect).toHaveBeenCalled();
  });

  it("keeps the exact original when a browser cannot supply a canvas", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const text = " " + coffee3 + "\n";
    const { container } = render(picture(text));
    fireEvent.click(await screen.findByRole("button", { name: /View image/ }));
    await waitFor(() => expect(container.textContent).toBe(text));
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("leaves malformed and mixed messages alone even alongside a valid drawing", async () => {
    const samples = ["im3:1n1(VLCA", coffee4 + "AA", "im4:" + "A".repeat(509), "sent " + coffee3];
    render(<>{samples.map((sample) => <div key={sample}>{picture(sample)}</div>)}{picture(coffee3)}</>);
    await screen.findByRole("button", { name: /View image/ });
    for (const sample of samples) expect(screen.getByText(sample)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /View image/ })).toHaveLength(1);
  });
});
