import "@testing-library/jest-dom/vitest";

// jsdom doesn't implement the native dialog lifecycle.
HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
HTMLDialogElement.prototype.close ??= function () {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};
