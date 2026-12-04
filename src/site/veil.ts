/* The page turn. Leaving a page, the screen sets itself in type; the next
   page resolves out of the same type. The canvas lives on <body> so the one
   covered frame survives the moment React swaps the pages underneath it. */

export const veil: { cv: HTMLCanvasElement | null; pending: { ink: string } | null } = { cv: null, pending: null };

export function veilCanvas(): HTMLCanvasElement {
  if (!veil.cv) {
    const c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2147482000;pointer-events:none';
    document.body.appendChild(c);
    veil.cv = c;
  }
  return veil.cv;
}

export function dropVeil() {
  veil.cv?.remove();
  veil.cv = null;
  veil.pending = null;
}
