import { PanelBody, TextControl, ToggleControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { CardAnimationSettings } from './card-animation-settings';

type Attributes = {
	showImage?: boolean;
	showDate?: boolean;
	showTime?: boolean;
	showLocation?: boolean;
	showDescription?: boolean;
	showRegisterButton?: boolean;
	registerButtonText?: string;
	enableCardScrollAnimation?: boolean;
	cardScrollAnimationStyle?: 'default' | 'sequential';
};

const fields = [
	['showImage', __('Show image', 'nextora')],
	['showDate', __('Show date badge', 'nextora')],
	['showTime', __('Show event time', 'nextora')],
	['showLocation', __('Show location', 'nextora')],
	['showDescription', __('Show description', 'nextora')],
	['showRegisterButton', __('Show event link', 'nextora')],
] as const;

export function CedarbrookSettings({ attributes, setAttributes }: {
	attributes: Attributes;
	setAttributes: (attributes: Partial<Attributes>) => void;
}) {
	return (
		<>
			<PanelBody title={__('Card settings', 'nextora')} initialOpen>
				{fields.map(([name, label]) => (
					<ToggleControl key={name} label={label} checked={Boolean(attributes[name])} onChange={(value) => setAttributes({ [name]: value })} />
				))}
				{attributes.showRegisterButton && (
					<TextControl
						label={__('Default link text', 'nextora')}
						value={attributes.registerButtonText ?? ''}
						onChange={(registerButtonText) => setAttributes({ registerButtonText })}
					/>
				)}
			</PanelBody>
			<CardAnimationSettings attributes={attributes} setAttributes={setAttributes} />
		</>
	);
}
