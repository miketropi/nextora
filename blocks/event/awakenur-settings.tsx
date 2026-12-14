import { PanelColorSettings } from '@wordpress/block-editor';
import { PanelBody, TextControl, ToggleControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import {
	colorValueForPicker,
	getMergedPaletteEntries,
	normalizeColorForStorage,
	useThemeColorPalette,
} from '../advanced-icon/color-utils';
import type { EventAttributes } from './types';

type GridOptions = Pick<EventAttributes,
	| 'showDate' | 'showImage' | 'showTime' | 'showLocation' | 'showRegisterButton'
	| 'registerButtonText' | 'cardBackgroundColor' | 'dateBackgroundColor' | 'dateDayColor'
	| 'titleColor' | 'metaColor' | 'registerBackgroundColor' | 'registerTextColor'
>;

interface Props {
	attributes: GridOptions;
	setAttributes: (attributes: Partial<GridOptions>) => void;
}

export function AwakenurSettings({ attributes, setAttributes }: Props) {
	const palette = useThemeColorPalette();
	const lookup = getMergedPaletteEntries(palette);
	const colorProps = (key: keyof Pick<GridOptions,
		| 'cardBackgroundColor' | 'dateBackgroundColor' | 'dateDayColor' | 'titleColor'
		| 'metaColor' | 'registerBackgroundColor' | 'registerTextColor'
	>, label: string) => ({
		label,
		value: colorValueForPicker(attributes[key], palette, lookup),
		onChange: (value: string | undefined) => setAttributes({ [key]: normalizeColorForStorage(value, lookup) }),
	});

	const fields = [
		['showImage', __('Show image', 'nextora')],
		['showDate', __('Show date', 'nextora')],
		['showTime', __('Show start time', 'nextora')],
		['showLocation', __('Show location', 'nextora')],
		['showRegisterButton', __('Show register button', 'nextora')],
	] as const;

	return (
		<>
			<PanelBody title={__('Gracewell Settings', 'nextora')} initialOpen>
				{fields.map(([key, label]) => (
					<ToggleControl
						key={key}
						label={label}
						checked={attributes[key] !== false}
						onChange={(value: boolean) => setAttributes({ [key]: value })}
					/>
				))}
				{attributes.showRegisterButton !== false && (
					<TextControl
						label={__('Register button text', 'nextora')}
						value={attributes.registerButtonText}
						onChange={(value: string) => setAttributes({ registerButtonText: value })}
					/>
				)}
			</PanelBody>
			<PanelColorSettings
				title={__('Colors', 'nextora')}
				colorSettings={[
					colorProps('cardBackgroundColor', __('Card background', 'nextora')),
					colorProps('dateBackgroundColor', __('Date background', 'nextora')),
					colorProps('dateDayColor', __('Date text', 'nextora')),
					colorProps('titleColor', __('Event title', 'nextora')),
					colorProps('metaColor', __('Time and location', 'nextora')),
					colorProps('registerBackgroundColor', __('Register button background', 'nextora')),
					colorProps('registerTextColor', __('Register button text', 'nextora')),
				]}
			/>
		</>
	);
}
