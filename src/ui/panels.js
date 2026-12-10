// Shows one statically rendered .panel inside the <dialog>; moves it back on close.
export function createPanels({ onClose } = {}) {
  const dlg = document.getElementById('panel-dialog');
  const body = dlg.querySelector('.dialog-body');
  const home = document.getElementById('panels');
  let current = null;

  const restore = () => {
    if (!current) return;
    current.querySelectorAll('video').forEach((v) => v.pause());
    home.append(current);
    current = null;
  };

  dlg.addEventListener('close', () => {
    restore();
    onClose?.();
  });
  // Click on the backdrop (the dialog element itself, outside its box) closes.
  dlg.addEventListener('click', (e) => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) dlg.close();
  });
  dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());

  return {
    get route() {
      return current?.dataset.panel ?? null;
    },
    open(route) {
      const panel = document.querySelector(`.panel[data-panel="${CSS.escape(route)}"]`);
      if (!panel) return false;
      if (current === panel && dlg.open) return true;
      restore();
      current = panel;
      body.append(panel);
      dlg.setAttribute('aria-labelledby', panel.getAttribute('aria-labelledby'));
      if (!dlg.open) dlg.showModal();
      dlg.scrollTop = 0;
      body.scrollTop = 0;
      return true;
    },
    close() {
      if (dlg.open) dlg.close();
    },
  };
}
