import { PanelBody, SelectControl, ToggleControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';

interface CardAnimationAttributes {
	enableCardScrollAnimation?: boolean;
	cardScrollAnimationStyle?: 'default' | 'sequential';
}

interface CardAnimationSettingsProps {
	attributes: CardAnimationAttributes;
	setAttributes: (attributes: Partial<CardAnimationAttributes>) => void;
}

export function CardAnimationSettings({ attributes, setAttributes }: CardAnimationSettingsProps) {
	return (
		<PanelBody title={__('Animation', 'nextora')} initialOpen={false}>
			<ToggleControl
				label={__('Animate on scroll', 'nextora')}
				checked={Boolean(attributes.enableCardScrollAnimation)}
				onChange={(enableCardScrollAnimation) => setAttributes({ enableCardScrollAnimation })}
			/>
			{attributes.enableCardScrollAnimation && (
				<SelectControl
					label={__('Animation style', 'nextora')}
					value={attributes.cardScrollAnimationStyle ?? 'sequential'}
					options={[
						{ label: __('Default (fade in together)', 'nextora'), value: 'default' },
						{ label: __('Sequential (stagger per card)', 'nextora'), value: 'sequential' },
					]}
					onChange={(value) => setAttributes({ cardScrollAnimationStyle: value === 'default' ? 'default' : 'sequential' })}
				/>
			)}
		</PanelBody>
	);
}
