/** Replaces the test document's body with the given markup (test fixtures, not UI copy). */
export function setBody(markup: string): void {
  document.body.innerHTML = markup;
}

/** Removes every attribute of the root element, such as the marks the app wrote there. */
export function clearRoot(): void {
  const root = document.documentElement;
  for (const name of root.getAttributeNames()) {
    root.removeAttribute(name);
  }
}

/** Waits a few animation frames, enough for a draw that is due to land. */
export async function frames(): Promise<void> {
  for (let frame = 0; frame < 4; frame++) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}
