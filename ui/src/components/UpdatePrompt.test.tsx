import { StrictMode } from "react";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { messages } from "../i18n";
import { UpdatePrompt } from "./UpdatePrompt";

// jsdom doesn't implement the native dialog lifecycle.
HTMLDialogElement.prototype.showModal = function () { this.open = true; };
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};

afterEach(() => {
  cleanup();
  clearMocks();
  vi.restoreAllMocks();
});

const available = { rid: 8, currentVersion: "0.1.0", version: "0.2.0", rawJson: {} };

it("checks once, waits for the editor, and releases a declined update without downloading", async () => {
  const calls: string[] = [];
  mockIPC((command) => {
    calls.push(command);
    return command === "plugin:updater|check" ? available : undefined;
  });
  const prompt = (defer: boolean) => (
    <StrictMode><UpdatePrompt t={messages.fr} defer={defer} /></StrictMode>
  );
  const { rerender } = render(prompt(true));
  await waitFor(() => expect(calls).toHaveLength(1));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  rerender(prompt(false));
  expect(await screen.findByRole("dialog", { name: "Mise à jour disponible" })).toHaveTextContent(/0\.1\.0.*0\.2\.0/);
  await userEvent.click(screen.getByRole("button", { name: "Plus tard" }));
  await waitFor(() => expect(calls).toEqual(["plugin:updater|check", "plugin:resources|close"]));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("only installs the offered update after consent and allows retry after an error", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const install = vi.fn().mockRejectedValueOnce(new Error("Invalid signature")).mockResolvedValueOnce(undefined);
  mockIPC((command, args) => {
    if (command === "plugin:updater|check") return available;
    if (command === "plugin:updater|download_and_install") return install(args);
  });
  render(<UpdatePrompt t={messages.en} defer={false} />);
  const button = await screen.findByRole("button", { name: "Install update" });
  expect(install).not.toHaveBeenCalled();
  await userEvent.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent("could not be installed");
  expect(install).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ rid: available.rid }));
  await userEvent.click(button);
  expect(install).toHaveBeenCalledTimes(2);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

it("keeps the workspace usable when the startup check fails offline", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  mockIPC(() => { throw new Error("Offline"); });
  render(<UpdatePrompt t={messages.en} defer={false} />);
  await waitFor(() => expect(warn).toHaveBeenCalledOnce());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
