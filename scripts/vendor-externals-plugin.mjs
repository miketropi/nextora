/**
 * esbuild plugin that externalizes GSAP, ScrollTrigger, and Swiper JS imports
 * to the shared `window.nextoraVendor` bundles registered by Nextora.
 *
 * Note: `swiper/css*` imports are intentionally NOT intercepted so block
 * `view.css` files continue to bundle cleanly without visual regressions.
 */

const VENDOR_MODULES = {
  gsap: `
const g = (typeof window !== 'undefined' && (window.nextoraVendor?.gsap || window.gsap)) || null;
export default g;
export const gsap = g;
`,
  'gsap/ScrollTrigger': `
const st = (typeof window !== 'undefined' && (window.nextoraVendor?.ScrollTrigger || window.ScrollTrigger)) || null;
export const ScrollTrigger = st;
export default st;
`,
  swiper: `
const S = (typeof window !== 'undefined' && window.nextoraVendor?.Swiper) || null;
export default S;
export const Swiper = S;
`,
  'swiper/modules': `
const m = (typeof window !== 'undefined' && window.nextoraVendor?.SwiperModules) || {};
export const A11y = m.A11y;
export const Autoplay = m.Autoplay;
export const EffectFade = m.EffectFade;
export const FreeMode = m.FreeMode;
export const Keyboard = m.Keyboard;
export const Navigation = m.Navigation;
export const Pagination = m.Pagination;
export default m;
`,
};

export const nextoraVendorExternalsPlugin = {
  name: 'nextora-vendor-externals',
  setup(build) {
    build.onResolve(
      { filter: /^(?:gsap(?:\/ScrollTrigger)?|swiper(?:\/modules)?)$/ },
      (args) => ({
        path: args.path,
        namespace: 'nextora-vendor',
      })
    );

    build.onLoad({ filter: /.*/, namespace: 'nextora-vendor' }, (args) => {
      const contents = VENDOR_MODULES[args.path];
      if (!contents) {
        return null;
      }
      return {
        contents,
        loader: 'js',
      };
    });
  },
};

/**
 * Inspect an esbuild metafile output entry and return the WordPress vendor
 * script handles required by that bundle.
 *
 * @param {import('esbuild').Metafile | undefined} metafile
 * @param {string} outFileRelative e.g. 'blocks/box-icon/view.js'
 * @returns {string[]}
 */
export function resolveVendorDepsFromMetafile(metafile, outFileRelative) {
  const deps = [];
  if (!metafile?.outputs) {
    return deps;
  }

  // esbuild uses forward slashes in metafile paths, including on Windows.
  const normalized = outFileRelative.replace(/\\/g, '/').replace(/^\.\//, '');
  const outputMeta = metafile.outputs[normalized] || metafile.outputs[outFileRelative];
  if (!outputMeta?.inputs) {
    return deps;
  }

  const inputKeys = Object.keys(outputMeta.inputs);
  if (
    inputKeys.includes('nextora-vendor:gsap') ||
    inputKeys.includes('nextora-vendor:gsap/ScrollTrigger')
  ) {
    deps.push('nextora-vendor-gsap');
  }
  if (
    inputKeys.includes('nextora-vendor:swiper') ||
    inputKeys.includes('nextora-vendor:swiper/modules')
  ) {
    deps.push('nextora-vendor-swiper');
  }

  return deps;
}
