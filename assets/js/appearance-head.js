/**
 * Resolve saved Appearance before the first paint and prioritize its font files.
 * WordPress inlines this script above the queued stylesheets.
 */
( function ( config ) {
	'use strict';

	var owns = function ( object, key ) {
		return Object.prototype.hasOwnProperty.call( object, key );
	};
	var params = new URLSearchParams( window.location.search );
	var prefs = {};
	var saved = false;
	var previousDemo = null;
	try {
		var stored = localStorage.getItem( 'nextora-scheme-preferences' );
		var legacyColor = localStorage.getItem( 'nextora-color-scheme' );
		saved = stored !== null || Boolean( legacyColor );
		prefs = ( stored && JSON.parse( stored ) ) || { color: legacyColor };
		previousDemo = localStorage.getItem( 'nextora-scheme-demo' );
	} catch ( error ) {}

	var page = config.resetTheme;
	var urlTheme = params.get( 'theme' );
	var urlFont = params.get( 'font' );
	var theme = [ urlTheme, page, config.pageTheme, prefs.theme, previousDemo, config.initial.theme ].find( function ( key ) {
		return owns( config.themes, key );
	} ) || null;
	var pageKey = page || theme;
	var font = null;
	if ( owns( config.presets, urlFont ) ) {
		font = urlFont;
	} else if ( owns( config.presets, prefs.font ) && ( prefs.fontPage === pageKey || ( ! pageKey && ! prefs.fontPage ) ) ) {
		font = prefs.font;
	} else if ( ! saved && ! theme && owns( config.presets, config.initial.font ) ) {
		font = config.initial.font;
	}

	var root = document.documentElement;
	var overrides = config.presets[ font ] || config.themes[ theme ];
	if ( overrides ) {
		Object.keys( overrides ).forEach( function ( role ) {
			if ( role !== 'fontSlugs' && overrides[ role ] ) {
				root.style.setProperty( '--nextora-font-' + role, overrides[ role ] );
			}
		} );
	}
	var knownSlugs = new Set( config.fontSlugs );
	Object.values( config.themes ).forEach( function ( preset ) {
		preset.fontSlugs.forEach( function ( slug ) { knownSlugs.add( slug ); } );
	} );

	function buildClassFallbacks( activeSlugs, extraSlugs ) {
		var available = new Set( activeSlugs );
		var selectors = Array.from( new Set( [ ...knownSlugs, ...extraSlugs ] ) )
			.filter( function ( slug ) { return /^[a-z0-9_-]+$/i.test( slug ) && ! available.has( slug ); } )
			.map( function ( slug ) { return '.has-' + slug + '-font-family'; } );
		if ( selectors.length === 0 ) {
			return '';
		}
		var fonts = ':is(' + selectors.join( ',' ) + ')';
		return ':root ' + fonts + '{font-family:var(--nextora-font-body)!important}' +
			':root :is(h1,h2,h3,h4,h5,h6)' + fonts + '{font-family:var(--nextora-font-heading)!important}';
	}

	if ( config.themes[ theme ] ) {
		var fallback = document.createElement( 'style' );
		fallback.id = 'nextora-scheme-font-fallbacks';
		fallback.textContent = buildClassFallbacks( config.themes[ theme ].fontSlugs, [] );
		document.head.appendChild( fallback );
	}
	window.NEXTORA_INITIAL_APPEARANCE = {
		theme: theme,
		font: font,
		managedFonts: Object.keys( config.catalog ),
		buildClassFallbacks: buildClassFallbacks,
	};

	var roles = overrides || config.baseline;
	var bodyFamily = roles.body || '';
	var headingFamily = roles.heading || bodyFamily;
	var isVietnamese = /^vi(?:-|$)/i.test( root.lang );
	var preloaded = new Set();
	[ [ bodyFamily, 400 ], [ headingFamily, 600 ] ].forEach( function ( role ) {
		var family = role[ 0 ].split( ',' )[ 0 ].trim().replace( /^['"]|['"]$/g, '' );
		if ( ! owns( config.catalog, family ) ) {
			return;
		}
		var subsets = config.catalog[ family ];
		function preload( faces ) {
			var face = faces && faces.find( function ( candidate ) {
				return candidate[ 0 ] <= role[ 1 ] && role[ 1 ] <= candidate[ 1 ];
			} );
			if ( ! face || preloaded.has( face[ 2 ] ) ) {
				return;
			}
			if ( preloaded.size === 0 ) {
				var connection = document.createElement( 'link' );
				connection.rel = 'preconnect';
				connection.href = 'https://fonts.gstatic.com';
				connection.crossOrigin = 'anonymous';
				document.head.appendChild( connection );
			}
			var link = document.createElement( 'link' );
			link.rel = 'preload';
			link.as = 'font';
			link.type = 'font/woff2';
			link.crossOrigin = 'anonymous';
			link.setAttribute( 'fetchpriority', 'high' );
			link.href = face[ 2 ];
			document.head.appendChild( link );
			preloaded.add( face[ 2 ] );
		}
		preload( subsets.latin || subsets.all );
		if ( isVietnamese ) {
			preload( subsets.vietnamese );
		}
	} );
} )( /* NEXTORA_APPEARANCE_CONFIG */ {} );
