import { registerBlockType, type BlockConfiguration } from '@wordpress/blocks';
import Edit, { type Attributes } from './edit';
import metadata from './block.json';

registerBlockType(metadata as BlockConfiguration<Attributes>, {
  edit: Edit,
  save: () => null,
});
