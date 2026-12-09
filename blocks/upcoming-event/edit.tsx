import { InspectorControls, useBlockProps } from '@wordpress/block-editor';
import type { BlockEditProps } from '@wordpress/blocks';
import { PanelBody, Placeholder, SelectControl, TextControl, ToggleControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import ServerSideRender from '@wordpress/server-side-render';

export type Attributes = {
  template: "default" | "cedarbrook";
  repeatWeekly: boolean;
  heading: string;
  location: string;
  startAt: string;
  timeZone: string;
  eventsUrl: string;
  eventsLabel: string;
};

export default function Edit({ attributes, setAttributes }: BlockEditProps<Attributes>) {
  const blockProps = useBlockProps();
  const { heading, location, startAt, timeZone, eventsUrl, eventsLabel } = attributes;

  return (
    <>
      <InspectorControls>
        <PanelBody title={__('Event details', 'nextora')}>
          <SelectControl
            label={__('Template', 'nextora')}
            value={attributes.template}
            options={[
              { label: __('Default', 'nextora'), value: 'default' },
              { label: __('Cedarbrook', 'nextora'), value: 'cedarbrook' },
            ]}
            onChange={(template) => setAttributes({ template })}
          />
          <ToggleControl
            label={__('Repeat weekly', 'nextora')}
            checked={attributes.repeatWeekly}
            onChange={(repeatWeekly) => setAttributes({ repeatWeekly })}
          />
          <TextControl
            label={__('Event title', 'nextora')}
            value={heading}
            onChange={(value) => setAttributes({ heading: value })}
          />
          <TextControl
            label={__('Start date and time', 'nextora')}
            type="datetime-local"
            value={startAt}
            onChange={(value) => setAttributes({ startAt: value })}
          />
          <TextControl
            label={__('Event time zone', 'nextora')}
            help={__('Leave blank to use the site time zone, or enter a time zone such as America/Chicago.', 'nextora')}
            value={timeZone}
            onChange={(value) => setAttributes({ timeZone: value })}
          />
          <TextControl
            label={__('Location', 'nextora')}
            value={location}
            onChange={(value) => setAttributes({ location: value })}
          />
        </PanelBody>
        <PanelBody title={__('Events link', 'nextora')} initialOpen={false}>
          <TextControl
            label={__('Link URL', 'nextora')}
            help={__('Leave blank to hide the events button.', 'nextora')}
            value={eventsUrl}
            onChange={(value) => setAttributes({ eventsUrl: value })}
          />
          <TextControl
            label={__('Link text', 'nextora')}
            placeholder={__('All Events', 'nextora')}
            value={eventsLabel}
            onChange={(value) => setAttributes({ eventsLabel: value })}
          />
        </PanelBody>
      </InspectorControls>
      <div {...blockProps}>
        {heading.trim() || location.trim() || startAt ? (
          <ServerSideRender
            block="nextora/upcoming-event"
            attributes={attributes}
          />
        ) : (
          <Placeholder
            icon="calendar-alt"
            label={__('Upcoming Event', 'nextora')}
            instructions={__('Set the event details in the block sidebar.', 'nextora')}
          />
        )}
      </div>
    </>
  );
}
