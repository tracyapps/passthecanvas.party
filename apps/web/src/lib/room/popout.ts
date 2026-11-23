// The room strip in its own always-on-top window (Document Picture-in-Picture).
// Chrome and Edge only for now: everywhere else the option is hidden, and the
// strip stays along the top or in a small window on the page.
import { mount, unmount, type Component } from 'svelte';

interface PipWindowApi {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
}

function pipApi(): PipWindowApi | null {
  return (window as unknown as { documentPictureInPicture?: PipWindowApi }).documentPictureInPicture ?? null;
}

/** True when this browser can pop the strip out into its own window. */
export function canPopOut() {
  return pipApi() !== null;
}

/**
 * Open `component` in a picture-in-picture window with these props (pass
 * getters to keep them live). Calls `onclose` when the window closes.
 * Returns a function that closes it from here.
 */
export async function popOut<Props extends Record<string, unknown>>(component: Component<Props>, props: Props, onclose: () => void, size = { width: 720, height: 190 }) {
  const api = pipApi();
  if (!api) return null;
  const pip = await api.requestWindow(size);

  // Bring the page's styles along (fonts, tokens and the component's own CSS).
  for (const node of document.head.querySelectorAll('style, link[rel="stylesheet"]')) {
    pip.document.head.appendChild(node.cloneNode(true));
  }
  pip.document.title = 'Around the room — Pass the Canvas';
  pip.document.body.style.cssText = 'margin:0;padding:8px;background:#0c0806;color:#f3ead9;display:grid;place-items:center;min-height:100vh;box-sizing:border-box;';

  const app = mount(component, { target: pip.document.body, props });
  let closed = false;
  const finish = () => {
    if (closed) return;
    closed = true;
    void unmount(app);
    onclose();
  };
  pip.addEventListener('pagehide', finish);
  return () => {
    finish();
    pip.close();
  };
}
