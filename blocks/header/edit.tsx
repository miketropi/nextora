// @ts-nocheck
import { __ } from '@wordpress/i18n';
import {
  useBlockProps,
  InspectorControls,
  MediaUpload,
  MediaUploadCheck,
  URLInput,
  useSetting,
  __experimentalSpacingSizesControl as SpacingSizesControl,
  __experimentalBorderRadiusControl as BorderRadiusControl,
} from '@wordpress/block-editor';
import { useMemo, useState, useEffect } from '@wordpress/element';
import {
  Disabled,
  PanelBody,
  ToggleControl,
  TextControl,
  RangeControl,
  SelectControl,
  Notice,
  Button,
  ColorPalette,
  BaseControl,
  FontSizePicker,
  CheckboxControl,
} from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';
import ServerSideRender from '@wordpress/server-side-render';
import { IconPicker } from '../advanced-icon/icon-picker';
import { LucideSvgPreview } from '../advanced-icon/lucide-preview';
import metadata from './block.json';

const DEFAULT_FOLLOW_US_SOCIALS = [
  { network: 'instagram', url: '', enabled: true },
  { network: 'facebook', url: '', enabled: true },
  { network: 'pinterest', url: '', enabled: true },
  { network: 'youtube', url: '', enabled: true },
  { network: 'tiktok', url: '', enabled: true },
  { network: 'x', url: '', enabled: true },
];

const FOLLOW_US_SOCIAL_LABELS = {
  instagram: __('Instagram', 'nextora'),
  facebook: __('Facebook', 'nextora'),
  pinterest: __('Pinterest', 'nextora'),
  youtube: __('YouTube', 'nextora'),
  tiktok: __('TikTok', 'nextora'),
  x: __('X', 'nextora'),
};

const PRESET_FONT_SIZE_SLUGS = new Set([
  'small',
  'base',
  'medium',
  'medium-plus',
  'large',
  'x-large',
  'xx-large',
]);

function isPresetFontSize(
  val: string | undefined,
  fontSizes: Array<{ slug?: string }> = []
): boolean {
  if (!val) {
    return false;
  }
  const lower = val.trim().toLowerCase();
  if (/^[\d.]+(?:px|rem|em|vw|vh|%)?$/i.test(lower) || /^clamp\(/i.test(lower)) {
    return false;
  }
  return (
    PRESET_FONT_SIZE_SLUGS.has(lower) ||
    fontSizes.some((item) => item.slug?.toLowerCase() === lower)
  );
}

function normalizeFontSizeAttribute(
  value: number | string | undefined,
  selectedItem?: { slug?: string }
): string {
  if (value === undefined || value === '') {
    return '';
  }
  if (selectedItem?.slug) {
    return selectedItem.slug;
  }
  const str = String(value).trim();
  if (/^\d+(\.\d+)?$/.test(str)) {
    return `${str}px`;
  }
  return str;
}

export default function HeaderEdit({ attributes, setAttributes }) {
  const {
    logoType,
    logoImageUrl,
    logoImageUrlMobile,
    useHomepageLogo,
    logoText,
    logoWidth,
    logoWidthMobile,
    logoLink,
    menuId,
    menuLocation,
    useMobileMenu = false,
    mobileMenuId = 0,
    menuDepth,
    menuItemSpacing,
    menuItemFontSize,
    submenuItemFontSize,
    showFollowUs,
    showFollowUsMobile,
    followUsLabel,
    followUsSupportText,
    followUsEmail,
    followUsEmailLink,
    followUsPhone,
    followUsPhoneUrl,
    followUsTrigger,
    followUsContactButtonText,
    followUsContactButtonUrl,
    followUsContactButtonTarget,
    followUsSocials,
    showSearch,
    searchMode,
    showMiniCart,
    showMyAccount,
    myAccountIconOnly,
    showDonorAccount = false,
    donorAccountIconOnly = true,
    showSearchMobile,
    showCartMobile,
    showCtaButton,
    enableDonationPopup = false,
    donationCampaignId = 0,
    ctaButtonText,
    ctaButtonUrl,
    ctaButtonTarget,
    ctaButtonStyle,
    showCtaButtonMobile,
    ctaButtonPadding,
    ctaButtonBorderRadius,
    ctaButtonShowIcon = false,
    ctaButtonIconName = 'arrow-right',
    ctaButtonIconPosition = 'right',
    ctaButtonIconSize = 20,
    ctaButtonIconStrokeWidth = 2,
    stickyHeader,
    stickyStyle,
    showBottomBorder,
    bottomBorderColor,
    headerLayout,
    innerMaxWidth,
    mobileBreakpoint,
  } = attributes;

  const supportsHomeLogos = window.nextoraHeaderEditor?.supportsHomeLogos === true;
  const homepageLogoActive = supportsHomeLogos && useHomepageLogo === true;

  const menus = useSelect(
    (select) => select(coreStore).getEntityRecords('root', 'menu', { per_page: -1, context: 'view' }) ?? [],
    []
  );

  const siteTitle = useSelect(
    (select) => {
      const site = select(coreStore).getEntityRecord('root', 'site');
      return typeof site?.title === 'string' ? site.title : '';
    },
    []
  );

  const menuOptions = [
    { label: __('— Theme location fallback —', 'nextora'), value: 0 },
    ...(Array.isArray(menus)
      ? menus.map((m) => ({ label: m.name || `#${m.id}`, value: m.id }))
      : []),
  ];

  const mobileMenuOptions = [
    { label: __('— Use desktop menu —', 'nextora'), value: 0 },
    ...(Array.isArray(menus)
      ? menus.map((m) => ({ label: m.name || `#${m.id}`, value: m.id }))
      : []),
  ];

  const isWooCommerceActive = useSelect((select) => {
    if (typeof window !== 'undefined' && window.nextoraIconBlock?.isWooCommerceActive !== undefined) {
      return !!window.nextoraIconBlock.isWooCommerceActive;
    }
    const pt = select(coreStore).getPostType('product');
    return !!pt;
  }, []);

  const isGiftFlowActive = useSelect((select) => {
    if (typeof window !== 'undefined' && window.nextoraIconBlock?.isGiftFlowActive !== undefined) {
      return !!window.nextoraIconBlock.isGiftFlowActive;
    }
    const pt = select(coreStore).getPostType('campaign');
    return !!pt;
  }, []);

  const campaigns = useSelect(
    (select) => {
      if (!isGiftFlowActive) return [];
      return (
        select(coreStore).getEntityRecords('postType', 'campaign', {
          per_page: 100,
          status: 'publish',
        }) ?? []
      );
    },
    [isGiftFlowActive]
  );

  const campaignOptions = useMemo(() => {
    const list = Array.isArray(campaigns) ? campaigns : [];
    return [
      { label: __('— Select donation campaign —', 'nextora'), value: 0 },
      ...list.map((c) => {
        const rawTitle =
          typeof c?.title === 'object' ? c.title?.rendered || c.title?.raw : c?.title;
        const cleanTitle = (rawTitle || `#${c.id}`)
          .replace(/&amp;/g, '&')
          .replace(/&#8211;/g, '–')
          .replace(/&#8217;/g, "'")
          .replace(/&#038;/g, '&');
        return {
          label: cleanTitle,
          value: Number(c.id),
        };
      }),
    ];
  }, [campaigns]);

  const themeColorPaletteRaw = useSelect((select) => {
    try {
      const s = select('core/block-editor').getSettings() ?? {};
      if (Array.isArray(s.colors) && s.colors.length) {
        return s.colors;
      }
      if (Array.isArray(s.color?.palette)) {
        return s.color.palette;
      }
    } catch {
      /* getSettings unavailable in some editor contexts */
    }
    return [];
  }, []);

  const themeColorPalette = useMemo(() => {
    if (!Array.isArray(themeColorPaletteRaw)) {
      return [];
    }
    return themeColorPaletteRaw.filter(
      (c) =>
        c &&
        typeof c === 'object' &&
        typeof (c.color ?? c.value) === 'string'
    );
  }, [themeColorPaletteRaw]);

  const themeFontSizes = useSetting('typography.fontSizes') || [];

  const menuItemSpacingOptions = useMemo(() => [
    { label: __('— Theme default —', 'nextora'), value: '' },
    { label: __('Tiny', 'nextora'), value: '10' },
    { label: __('Small', 'nextora'), value: '20' },
    { label: __('Medium', 'nextora'), value: '30' },
    { label: __('Large', 'nextora'), value: '40' },
    { label: __('X-Large', 'nextora'), value: '50' },
    { label: __('XX-Large', 'nextora'), value: '60' },
  ], []);

  const blockProps = useBlockProps({
    className: 'nextora-header-block--editor',
  });

  const desktopLogoWidth =
    typeof logoWidth === 'number' && logoWidth > 0 ? logoWidth : 150;
  const mobileLogoWidth =
    typeof logoWidthMobile === 'number' && logoWidthMobile > 0
      ? logoWidthMobile
      : desktopLogoWidth;

  const followUsSocialRows = useMemo(() => {
    const raw = Array.isArray(followUsSocials) ? followUsSocials : DEFAULT_FOLLOW_US_SOCIALS;
    const byNetwork = {};
    raw.forEach((row) => {
      if (row && typeof row === 'object' && typeof row.network === 'string') {
        byNetwork[row.network] = row;
      }
    });
    return DEFAULT_FOLLOW_US_SOCIALS.map(
      (fallback) => byNetwork[fallback.network] ?? fallback
    );
  }, [followUsSocials]);

  const ctaPaddingValues = useMemo(() => {
    const raw = ctaButtonPadding && typeof ctaButtonPadding === 'object' ? ctaButtonPadding : {};
    return {
      top: raw.top,
      right: raw.right,
      bottom: raw.bottom,
      left: raw.left,
    };
  }, [ctaButtonPadding]);

  const ctaRadiusValues = useMemo(() => {
    if (!ctaButtonBorderRadius || typeof ctaButtonBorderRadius !== 'object') {
      return {};
    }
    return ctaButtonBorderRadius;
  }, [ctaButtonBorderRadius]);

  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [iconNodes, setIconNodes] = useState(null);

  useEffect(() => {
    if (!ctaButtonShowIcon) {
      setIconNodes(null);
      return;
    }

    const iconsUrl = window.nextoraIconBlock?.iconsUrl ?? '';
    if (!iconsUrl) {
      return;
    }

    let active = true;
    fetch(iconsUrl)
      .then((res) => res.json())
      .then((icons) => {
        if (!active) {
          return;
        }
        const found = Array.isArray(icons)
          ? icons.find((icon) => icon.name === ctaButtonIconName)
          : undefined;
        setIconNodes(found?.nodes ?? null);
      })
      .catch(() => { });

    return () => {
      active = false;
    };
  }, [ctaButtonShowIcon, ctaButtonIconName]);

  const updateFollowUsSocial = (network, patch) => {
    const next = followUsSocialRows.map((row) =>
      row.network === network ? { ...row, ...patch } : row
    );
    setAttributes({ followUsSocials: next });
  };

  return (
    <>
      <InspectorControls>
        <PanelBody title={__('Logo', 'nextora')} initialOpen>
          {!homepageLogoActive && (
            <p className="components-help-text" style={{ marginTop: 0 }}>
              {__(
                'Image: uses the logo uploaded below (saved on this block), or the site title when none is set. Text: uses the text below (defaults to the site title when empty). Optional mobile logo and max width apply on mobile screens.',
                'nextora'
              )}
            </p>
          )}
          <SelectControl
            label={__('Logo type', 'nextora')}
            value={homepageLogoActive ? 'image' : logoType}
            disabled={homepageLogoActive}
            options={[
              { label: __('Image', 'nextora'), value: 'image' },
              { label: __('Text', 'nextora'), value: 'text' },
            ]}
            onChange={(v) => setAttributes({ logoType: v })}
          />
          {homepageLogoActive || logoType === 'image' ? (
            <>
              <MediaUploadCheck>
                <MediaUpload
                  onSelect={(media) =>
                    setAttributes({
                      logoImageId: media.id,
                      logoImageUrl: media.url || '',
                      ...(supportsHomeLogos ? { useHomepageLogo: false } : {}),
                    })
                  }
                  allowedTypes={['image']}
                  value={attributes.logoImageId || 0}
                  render={({ open }) => (
                    <div className="nextora-header-block__editor-media">
                      {!homepageLogoActive && logoImageUrl ? (
                        <img
                          src={logoImageUrl}
                          alt=""
                          style={{ maxWidth: desktopLogoWidth, height: 'auto' }}
                        />
                      ) : null}
                      <Button variant="secondary" onClick={open} disabled={homepageLogoActive}>
                        {logoImageUrl ? __('Replace logo image', 'nextora') : __('Upload logo image', 'nextora')}
                      </Button>
                    </div>
                  )}
                />
              </MediaUploadCheck>
              {supportsHomeLogos && (
                <CheckboxControl
                  label={__('Use homepage logo', 'nextora')}
                  help={__(
                    'When enabled, the homepage logo replaces your custom desktop and mobile logos. Turn it off to use your custom logos again.',
                    'nextora'
                  )}
                  checked={homepageLogoActive}
                  onChange={(checked) => setAttributes({ useHomepageLogo: checked })}
                />
              )}
              <RangeControl
                label={__('Logo max width (px)', 'nextora')}
                value={desktopLogoWidth}
                onChange={(v) => setAttributes({ logoWidth: v ?? 150 })}
                min={40}
                max={400}
                help={__('Applies to the main logo image on desktop screens.', 'nextora')}
              />
              <p className="components-base-control__label" style={{ marginTop: '1rem' }}>
                {__('Mobile logo (optional)', 'nextora')}
              </p>
              {!homepageLogoActive && (
                <p className="components-help-text" style={{ marginTop: 0 }}>
                  {__(
                    'Shown on mobile screens. When empty, the main logo is used instead.',
                    'nextora'
                  )}
                </p>
              )}
              <MediaUploadCheck>
                <MediaUpload
                  onSelect={(media) =>
                    setAttributes({
                      logoImageIdMobile: media.id,
                      logoImageUrlMobile: media.url || '',
                      ...(supportsHomeLogos ? { useHomepageLogo: false } : {}),
                    })
                  }
                  allowedTypes={['image']}
                  value={attributes.logoImageIdMobile || 0}
                  render={({ open }) => (
                    <div className="nextora-header-block__editor-media">
                      {!homepageLogoActive && logoImageUrlMobile ? (
                        <img
                          src={logoImageUrlMobile}
                          alt=""
                          style={{ maxWidth: mobileLogoWidth, height: 'auto' }}
                        />
                      ) : null}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <Button variant="secondary" onClick={open} disabled={homepageLogoActive}>
                          {logoImageUrlMobile
                            ? __('Replace mobile logo', 'nextora')
                            : __('Upload mobile logo', 'nextora')}
                        </Button>
                        {logoImageUrlMobile ? (
                          <Button
                            variant="tertiary"
                            isDestructive
                            disabled={homepageLogoActive}
                            onClick={() =>
                              setAttributes({
                                logoImageIdMobile: 0,
                                logoImageUrlMobile: '',
                              })
                            }
                          >
                            {__('Remove mobile logo', 'nextora')}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  )}
                />
              </MediaUploadCheck>
              <RangeControl
                label={__('Logo max width mobile (px)', 'nextora')}
                value={mobileLogoWidth}
                onChange={(v) => setAttributes({ logoWidthMobile: v ?? 0 })}
                min={40}
                max={400}
                help={__(
                  'Below breakpoint. Starts at the desktop value until you change it.',
                  'nextora'
                )}
              />
            </>
          ) : (
            <TextControl
              label={__('Logo text', 'nextora')}
              value={logoText}
              onChange={(v) => setAttributes({ logoText: v })}
              placeholder={siteTitle || undefined}
              help={__(
                'Leave empty to use the site title on the front end.',
                'nextora'
              )}
            />
          )}
          <TextControl
            label={__('Home link (optional)', 'nextora')}
            value={logoLink}
            onChange={(v) => setAttributes({ logoLink: v })}
            help={__('Leave empty to use the site home URL.', 'nextora')}
          />
        </PanelBody>

        <PanelBody title={__('Navigation', 'nextora')} initialOpen>
          {(!menus || menus.length === 0) && (
            <Notice status="warning" isDismissible={false}>
              {__('Create a menu under Appearance → Menus (or Editor → Navigation) first.', 'nextora')}
            </Notice>
          )}
          <SelectControl
            label={__('Menu', 'nextora')}
            value={menuId}
            options={menuOptions}
            onChange={(v) => setAttributes({ menuId: parseInt(v, 10) || 0 })}
            help={__(
              'Pick a specific menu, or use the fallback location when nothing is selected.',
              'nextora'
            )}
          />
          <SelectControl
            label={__('Fallback location', 'nextora')}
            value={menuLocation}
            options={[
              { label: __('Primary', 'nextora'), value: 'primary' },
              { label: __('Footer', 'nextora'), value: 'footer' },
            ]}
            onChange={(v) => setAttributes({ menuLocation: v })}
            help={__('Used when no menu is chosen above.', 'nextora')}
          />
          <ToggleControl
            label={__('Use separate mobile menu', 'nextora')}
            checked={useMobileMenu}
            onChange={(v) => setAttributes({ useMobileMenu: v })}
            help={__(
              'Choose a different menu for the mobile drawer instead of reusing the desktop menu. Remember to keep it updated separately when pages change.',
              'nextora'
            )}
          />
          {useMobileMenu && (
            <SelectControl
              label={__('Mobile menu', 'nextora')}
              value={mobileMenuId}
              options={mobileMenuOptions}
              onChange={(v) => setAttributes({ mobileMenuId: parseInt(v, 10) || 0 })}
              help={__(
                'Shown in the mobile drawer. Falls back to the desktop menu if none is selected or the menu is empty.',
                'nextora'
              )}
            />
          )}
          <SelectControl
            label={__('Menu item spacing', 'nextora')}
            value={menuItemSpacing ?? ''}
            options={menuItemSpacingOptions}
            onChange={(v) => setAttributes({ menuItemSpacing: v ?? '' })}
            help={__('Horizontal gap between top-level menu items. Empty uses the theme default.', 'nextora')}
          />
          <BaseControl
            label={__('Menu item font size', 'nextora')}
            id="nextora-header-menu-item-font-size"
            help={__('Font size for top-level navigation items. Empty uses the header/theme default.', 'nextora')}
          >
            <FontSizePicker
              fontSizes={themeFontSizes}
              value={menuItemFontSize || undefined}
              valueMode={isPresetFontSize(menuItemFontSize, themeFontSizes) ? 'slug' : 'literal'}
              onChange={(value, selectedItem) =>
                setAttributes({
                  menuItemFontSize: normalizeFontSizeAttribute(value, selectedItem),
                })
              }
            />
          </BaseControl>
          <BaseControl
            label={__('Submenu item font size', 'nextora')}
            id="nextora-header-submenu-item-font-size"
            help={__('Font size for dropdown submenu items. Empty uses the theme default.', 'nextora')}
          >
            <FontSizePicker
              fontSizes={themeFontSizes}
              value={submenuItemFontSize || undefined}
              valueMode={isPresetFontSize(submenuItemFontSize, themeFontSizes) ? 'slug' : 'literal'}
              onChange={(value, selectedItem) =>
                setAttributes({
                  submenuItemFontSize: normalizeFontSizeAttribute(value, selectedItem),
                })
              }
            />
          </BaseControl>
        </PanelBody>

        <PanelBody title={__('Icons & utilities', 'nextora')} initialOpen>
          <ToggleControl
            label={__('Follow Us', 'nextora')}
            checked={showFollowUs}
            onChange={(v) => setAttributes({ showFollowUs: v })}
            help={__(
              'Shows a dropdown before the search icon with social links, contact details, and a Contact Us button.',
              'nextora'
            )}
          />
          {showFollowUs && (
            <PanelBody
              title={__('Follow Us settings', 'nextora')}
              initialOpen={false}
              className="nextora-header-block__editor-subpanel"
            >
              <ToggleControl
                label={__('Show Follow Us in header bar on small screens', 'nextora')}
                checked={showFollowUsMobile}
                onChange={(v) => setAttributes({ showFollowUsMobile: v })}
                help={__(
                  'When off, Follow Us appears inside the mobile menu instead of the header bar.',
                  'nextora'
                )}
              />
              <SelectControl
                label={__('Dropdown trigger', 'nextora')}
                value={followUsTrigger || 'both'}
                options={[
                  { label: __('Hover & Click', 'nextora'), value: 'both' },
                  { label: __('Hover only', 'nextora'), value: 'hover' },
                  { label: __('Click only', 'nextora'), value: 'click' },
                ]}
                onChange={(v) => setAttributes({ followUsTrigger: v })}
                help={__('Choose whether the dropdown opens on hover, click, or both.', 'nextora')}
              />
              <TextControl
                label={__('Trigger label', 'nextora')}
                value={followUsLabel}
                onChange={(v) => setAttributes({ followUsLabel: v ?? '' })}
                placeholder={__('Follow Us', 'nextora')}
              />
              <TextControl
                label={__('Support text', 'nextora')}
                value={followUsSupportText}
                onChange={(v) => setAttributes({ followUsSupportText: v ?? '' })}
                placeholder={__("We're here to help! Reach out anytime.", 'nextora')}
              />
              <p className="components-base-control__label" style={{ marginTop: '1rem' }}>
                {__('Social links', 'nextora')}
              </p>
              {followUsSocialRows.map((row) => (
                <div key={row.network} style={{ marginBottom: '0.75rem' }}>
                  <ToggleControl
                    label={FOLLOW_US_SOCIAL_LABELS[row.network] ?? row.network}
                    checked={!!row.enabled}
                    onChange={(v) => updateFollowUsSocial(row.network, { enabled: v })}
                  />
                  {row.enabled ? (
                    <URLInput
                      value={row.url || ''}
                      onChange={(url) => updateFollowUsSocial(row.network, { url: url ?? '' })}
                    />
                  ) : null}
                </div>
              ))}
              <TextControl
                label={__('Email display text', 'nextora')}
                value={followUsEmail}
                onChange={(v) => setAttributes({ followUsEmail: v ?? '' })}
                placeholder="support@gmail.com"
              />
              <TextControl
                label={__('Email link target (optional)', 'nextora')}
                value={followUsEmailLink}
                onChange={(v) => setAttributes({ followUsEmailLink: v ?? '' })}
                placeholder="mailto:bearsthemes@gmail.com"
                help={__('Leave empty to use mailto: with the display email above.', 'nextora')}
              />
              <TextControl
                label={__('Phone display text', 'nextora')}
                value={followUsPhone}
                onChange={(v) => setAttributes({ followUsPhone: v ?? '' })}
                placeholder="+1 (234) 567 890"
              />
              <TextControl
                label={__('Phone link target (optional)', 'nextora')}
                value={followUsPhoneUrl}
                onChange={(v) => setAttributes({ followUsPhoneUrl: v ?? '' })}
                placeholder="tel:1234567890"
                help={__('Leave empty to automatically use tel: with the phone digits.', 'nextora')}
              />
              <TextControl
                label={__('Contact Us button text', 'nextora')}
                value={followUsContactButtonText}
                onChange={(v) => setAttributes({ followUsContactButtonText: v ?? '' })}
                placeholder={__('Contact Us', 'nextora')}
              />
              <p className="components-base-control__label">{__('Contact Us button URL', 'nextora')}</p>
              <URLInput
                value={followUsContactButtonUrl}
                onChange={(url) => setAttributes({ followUsContactButtonUrl: url ?? '' })}
              />
              <ToggleControl
                label={__('Open Contact Us in new tab', 'nextora')}
                checked={followUsContactButtonTarget}
                onChange={(v) => setAttributes({ followUsContactButtonTarget: v })}
              />
            </PanelBody>
          )}

          <ToggleControl
            label={__('Search', 'nextora')}
            checked={showSearch}
            onChange={(v) => setAttributes({ showSearch: v })}
          />
          {showSearch && (
            <>
              <SelectControl
                label={__('Search style', 'nextora')}
                value={searchMode}
                options={[
                  { label: __('Modal (live spotlight)', 'nextora'), value: 'spotlight' },
                  { label: __('Simple form', 'nextora'), value: 'simple' },
                ]}
                onChange={(v) => setAttributes({ searchMode: v })}
              />
              <p className="components-help-text" style={{ marginBottom: '0.75rem' }}>
                {__(
                  'Modal copy and labels use the theme defaults. Add the Spotlight search block elsewhere or use developer hooks to change them.',
                  'nextora'
                )}
              </p>
            </>
          )}
          <ToggleControl
            label={__('Show search on small screens', 'nextora')}
            checked={showSearchMobile}
            onChange={(v) => setAttributes({ showSearchMobile: v })}
            disabled={!showSearch}
          />

          {isWooCommerceActive && (
            <>
              <p className="components-help-text" style={{ margin: '1rem 0 0.35rem' }}>
                {__('WooCommerce (when active)', 'nextora')}
              </p>
              <ToggleControl
                label={__('Shopping cart', 'nextora')}
                checked={showMiniCart}
                onChange={(v) => setAttributes({ showMiniCart: v })}
                help={__(
                  'Uses the official WooCommerce Mini-Cart block (drawer and live cart updates).',
                  'nextora',
                )}
              />
              <ToggleControl
                label={__('My account', 'nextora')}
                checked={showMyAccount}
                onChange={(v) =>
                  setAttributes({
                    showMyAccount: v,
                    ...(v ? { showDonorAccount: false } : {}),
                  })
                }
              />
              <ToggleControl
                label={__('Account: icon only', 'nextora')}
                checked={myAccountIconOnly}
                onChange={(v) => setAttributes({ myAccountIconOnly: v })}
                disabled={!showMyAccount}
              />
              <ToggleControl
                label={__('Show cart on small screens', 'nextora')}
                checked={showCartMobile}
                onChange={(v) => setAttributes({ showCartMobile: v })}
                disabled={!showMiniCart}
              />
            </>
          )}

          {isGiftFlowActive && (
            <>
              <p className="components-help-text" style={{ margin: '1rem 0 0.35rem' }}>
                {__('GiftFlow (when active)', 'nextora')}
              </p>
              <ToggleControl
                label={__('Donor account', 'nextora')}
                checked={showDonorAccount}
                onChange={(v) =>
                  setAttributes({
                    showDonorAccount: v,
                    ...(v ? { showMyAccount: false } : {}),
                  })
                }
              />
              <ToggleControl
                label={__('Account: icon only', 'nextora')}
                checked={donorAccountIconOnly}
                onChange={(v) => setAttributes({ donorAccountIconOnly: v })}
                disabled={!showDonorAccount}
              />
            </>
          )}

          <p className="components-help-text" style={{ margin: '1rem 0 0.35rem' }}>
            {__('Call to action', 'nextora')}
          </p>
          <ToggleControl
            label={__('Show CTA button', 'nextora')}
            checked={showCtaButton}
            onChange={(v) => setAttributes({ showCtaButton: v })}
            help={__(
              'Appears after the utility icons (search, cart, account).',
              'nextora',
            )}
          />
          {showCtaButton && (
            <>
              {isGiftFlowActive && (
                <>
                  <ToggleControl
                    label={__('Enable donation popup', 'nextora')}
                    checked={enableDonationPopup}
                    onChange={(v) => {
                      const updates: Record<string, unknown> = { enableDonationPopup: v };
                      if (v && (!ctaButtonText || ctaButtonText === 'Get started' || ctaButtonText === 'Get Started')) {
                        updates.ctaButtonText = __('Donation Now', 'nextora');
                      }
                      setAttributes(updates);
                    }}
                    help={__(
                      'When enabled, clicking this button triggers the GiftFlow donation popup.',
                      'nextora',
                    )}
                  />
                  {enableDonationPopup && (
                    <SelectControl
                      label={__('Select donation campaign', 'nextora')}
                      value={donationCampaignId}
                      options={campaignOptions}
                      onChange={(v) => setAttributes({ donationCampaignId: Number(v) || 0 })}
                      help={__(
                        'Choose which campaign will be loaded in the donation modal.',
                        'nextora',
                      )}
                    />
                  )}
                </>
              )}
              <TextControl
                label={__('Button text', 'nextora')}
                value={ctaButtonText}
                onChange={(v) => setAttributes({ ctaButtonText: v ?? '' })}
                placeholder={enableDonationPopup ? __('Donation Now', 'nextora') : __('Get started', 'nextora')}
              />
              {!enableDonationPopup && (
                <>
                  <p className="components-base-control__label">{__('Button URL', 'nextora')}</p>
                  <URLInput
                    value={ctaButtonUrl}
                    onChange={(url) => setAttributes({ ctaButtonUrl: url ?? '' })}
                  />
                  <ToggleControl
                    label={__('Open in new tab', 'nextora')}
                    checked={ctaButtonTarget}
                    onChange={(v) => setAttributes({ ctaButtonTarget: v })}
                  />
                </>
              )}
              <SelectControl
                label={__('Button style', 'nextora')}
                value={ctaButtonStyle}
                options={[
                  { label: __('Solid', 'nextora'), value: 'solid' },
                  { label: __('Outline', 'nextora'), value: 'outline' },
                ]}
                onChange={(v) => setAttributes({ ctaButtonStyle: v || 'solid' })}
              />
              <ToggleControl
                label={__('Show CTA on small screens', 'nextora')}
                checked={showCtaButtonMobile}
                onChange={(v) => setAttributes({ showCtaButtonMobile: v })}
              />
              <SpacingSizesControl
                label={__('Padding', 'nextora')}
                values={ctaPaddingValues}
                onChange={(next) =>
                  setAttributes({
                    ctaButtonPadding: next && typeof next === 'object' ? next : {},
                  })
                }
                sides={['horizontal', 'vertical']}
                minimumCustomValue={0}
              />
              <BorderRadiusControl
                values={ctaRadiusValues}
                onChange={(next) =>
                  setAttributes({
                    ctaButtonBorderRadius: next && typeof next === 'object' ? next : {},
                  })
                }
              />
              <ToggleControl
                label={__('Show icon', 'nextora')}
                checked={ctaButtonShowIcon}
                onChange={(v) => setAttributes({ ctaButtonShowIcon: v })}
                help={__(
                  'Add a Lucide icon inside the CTA button.',
                  'nextora',
                )}
              />
              {ctaButtonShowIcon && (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => setIconPickerOpen(true)}
                  >
                    {__('Choose icon', 'nextora')}
                    {`: ${ctaButtonIconName}`}
                  </Button>
                  <SelectControl
                    label={__('Icon position', 'nextora')}
                    value={ctaButtonIconPosition}
                    options={[
                      { label: __('Left of text', 'nextora'), value: 'left' },
                      { label: __('Right of text', 'nextora'), value: 'right' },
                    ]}
                    onChange={(v) => setAttributes({ ctaButtonIconPosition: v || 'right' })}
                  />
                  <RangeControl
                    label={__('Icon size (px)', 'nextora')}
                    value={ctaButtonIconSize}
                    onChange={(v) => setAttributes({ ctaButtonIconSize: v ?? 20 })}
                    min={12}
                    max={48}
                    step={1}
                  />
                  <RangeControl
                    label={__('Icon stroke width', 'nextora')}
                    value={ctaButtonIconStrokeWidth}
                    onChange={(v) => setAttributes({ ctaButtonIconStrokeWidth: v ?? 2 })}
                    min={0.5}
                    max={4}
                    step={0.5}
                  />
                  {iconNodes && (
                    <div style={{ marginTop: '0.5rem' }}>
                      <LucideSvgPreview
                        nodes={iconNodes}
                        size={ctaButtonIconSize}
                        color="currentColor"
                        strokeWidth={ctaButtonIconStrokeWidth}
                      />
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </PanelBody>

        <PanelBody title={__('Layout', 'nextora')} initialOpen={false}>
          <SelectControl
            label={__('Header layout', 'nextora')}
            value={headerLayout}
            options={[
              {
                label: __('Logo left · menu & icons right', 'nextora'),
                value: 'logo-nav-end',
              },
              {
                label: __('Logo left · menu center · icons right', 'nextora'),
                value: 'logo-nav-center',
              },
              {
                label: __('Menu left · logo center · icons right', 'nextora'),
                value: 'nav-start-logo-center',
              },
              {
                label: __('Two rows (logo & icons, then menu)', 'nextora'),
                value: 'two-row',
              },
            ]}
            onChange={(v) => setAttributes({ headerLayout: v })}
            help={__(
              'Wide layouts use the grid from 768px up. On smaller screens the bar stays compact: logo, utilities, and the menu button.',
              'nextora'
            )}
          />
          <TextControl
            label={__('Inner max width', 'nextora')}
            value={innerMaxWidth}
            onChange={(v) => setAttributes({ innerMaxWidth: v })}
            help={__(
              'Optional. Sets max-width only on the header content wrapper (.nextora-header-block__inner), e.g. 1200px, 75rem, or var(--wp--style--global--wide-size). Centers that row; background on the block is unchanged. Leave empty for no limit.',
              'nextora'
            )}
            autoComplete="off"
          />
          <ToggleControl
            label={__('Sticky header', 'nextora')}
            checked={stickyHeader}
            onChange={(v) => setAttributes({ stickyHeader: v })}
          />
          {stickyHeader && (
            <SelectControl
              label={__('When sticky', 'nextora')}
              value={stickyStyle}
              options={[
                { label: __('Always pinned', 'nextora'), value: 'always' },
                { label: __('Show when scrolling up', 'nextora'), value: 'scroll-up' },
              ]}
              onChange={(v) => setAttributes({ stickyStyle: v })}
              help={__(
                'Scroll-up hides the bar while reading downward and brings it back when scrolling up.',
                'nextora'
              )}
            />
          )}
        </PanelBody>

        <PanelBody title={__('Advanced', 'nextora')} initialOpen={false}>
          <RangeControl
            label={__('Submenu depth', 'nextora')}
            value={menuDepth}
            onChange={(v) => setAttributes({ menuDepth: v ?? 4 })}
            min={1}
            max={8}
            help={__('How many levels of nested items to output in the menu tree.', 'nextora')}
          />
        </PanelBody>
      </InspectorControls>

      <InspectorControls group="styles">
        <PanelBody title={__('Bottom border', 'nextora')} initialOpen>
          <ToggleControl
            label={__('Show border line', 'nextora')}
            checked={showBottomBorder}
            onChange={(v) => setAttributes({ showBottomBorder: v })}
            help={__('Draws a line along the bottom of the header band.', 'nextora')}
          />
          {showBottomBorder && (
            <>
              <p className="components-base-control__label" style={{ marginBottom: '0.5rem' }}>
                {__('Border color', 'nextora')}
              </p>
              <ColorPalette
                colors={themeColorPalette}
                value={bottomBorderColor || ''}
                onChange={(c) =>
                  setAttributes({ bottomBorderColor: typeof c === 'string' && c ? c : '' })
                }
              />
            </>
          )}
        </PanelBody>
      </InspectorControls>

      <div {...blockProps}>
        <Disabled>
          <ServerSideRender
            key={[
              logoType,
              logoImageUrl,
              logoImageUrlMobile,
              useHomepageLogo,
              desktopLogoWidth,
              mobileLogoWidth,
              showFollowUs,
              showFollowUsMobile,
              followUsLabel,
              followUsSupportText,
              followUsEmail,
              followUsEmailLink,
              followUsPhone,
              followUsPhoneUrl,
              followUsTrigger,
              followUsContactButtonText,
              followUsContactButtonUrl,
              JSON.stringify(followUsSocialRows),
              showSearch,
              searchMode,
              showSearchMobile,
              showCtaButton,
              enableDonationPopup,
              donationCampaignId,
              ctaButtonText,
              ctaButtonStyle,
              JSON.stringify(ctaPaddingValues),
              JSON.stringify(ctaRadiusValues),
              ctaButtonShowIcon,
              ctaButtonIconName,
              ctaButtonIconPosition,
              ctaButtonIconSize,
              ctaButtonIconStrokeWidth,
              menuId,
              menuLocation,
              useMobileMenu,
              mobileMenuId,
              menuItemSpacing,
              showMiniCart,
              showMyAccount,
              myAccountIconOnly,
              showDonorAccount,
              donorAccountIconOnly,
            ].join('|')}
            block={metadata.name}
            attributes={attributes}
            httpMethod="POST"
          />
        </Disabled>
      </div>

      {iconPickerOpen && (
        <IconPicker
          currentIcon={ctaButtonIconName}
          onSelect={(name) => {
            setAttributes({ ctaButtonIconName: name });
            setIconPickerOpen(false);
          }}
          onClose={() => setIconPickerOpen(false)}
        />
      )}
    </>
  );
}
