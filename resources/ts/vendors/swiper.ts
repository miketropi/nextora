/**
 * Shared Swiper vendor bundle (`assets/js/vendor-swiper.js`).
 *
 * Registered globally and enqueued only on pages whose blocks declare
 * `nextora-vendor-swiper` in `view.asset.php`.
 */

import Swiper from "swiper";
import {
	A11y,
	Autoplay,
	EffectFade,
	FreeMode,
	Keyboard,
	Navigation,
	Pagination,
} from "swiper/modules";

declare global {
	interface NextoraVendorRegistry {
		Swiper?: typeof Swiper;
		SwiperModules?: Record<string, unknown>;
	}
	interface Window {
		nextoraVendor?: NextoraVendorRegistry;
	}
}

window.nextoraVendor = Object.assign(window.nextoraVendor ?? {}, {
	Swiper,
	SwiperModules: {
		A11y,
		Autoplay,
		EffectFade,
		FreeMode,
		Keyboard,
		Navigation,
		Pagination,
	},
});
