import {
  EdgelessTemplatePanel,
  type TemplateManager,
} from '@blocksuite/affine/gfx/template';

// The built-in template galleries embed large JSON snapshots. Load them
// on demand when the template panel first asks for content so they stay
// off the boot-critical bundle.
function lazyTemplateManager(
  load: () => Promise<TemplateManager>
): TemplateManager {
  let manager: Promise<TemplateManager> | null = null;
  const get = () => (manager ??= load());
  return {
    list: async category => (await get()).list(category),
    categories: async () => (await get()).categories(),
    search: async (keyword, category) =>
      (await get()).search(keyword, category),
  };
}

export function registerTemplates() {
  EdgelessTemplatePanel.templates.extend(
    lazyTemplateManager(
      async () =>
        (await import('@affine/templates/stickers'))
          .builtInTemplates as TemplateManager
    )
  );
  EdgelessTemplatePanel.templates.extend(
    lazyTemplateManager(
      async () =>
        (await import('@affine/templates/edgeless'))
          .builtInTemplates as TemplateManager
    )
  );
}
