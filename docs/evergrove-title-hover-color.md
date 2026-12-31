# Scoped title hover color controls

| Block | Template | Color control | Attribute |
| --- | --- | --- | --- |
| `nextora/event-the-events-calendar` | Template 10 — Evergrove | Color Settings → Title Hover Color | `evergroveTitleHoverColor` |
| `nextora/blog-list-carousel` | Template 1 | Colors → Title Hover Color | `template1TitleHoverColor` |

Both controls accept theme presets and custom colors. Empty/reset retains the
existing Primary hover color. The same value applies to keyboard focus.

Controls appear only for the specified template. Their CSS variables are emitted
only for that template, so switching templates does not carry the override into
other designs. Normal title colors, other card elements and existing hover
triggers remain unchanged.
