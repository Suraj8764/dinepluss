---
name: "DinePlus — Candlelit Hospitality"
description: "A warm, intimate, fine-dining QR ordering design system built on dark wood, linen, burnt orange, and soft copper."
---

## Overview

DinePlus is a QR-based dine-in ordering experience for upscale, intimate restaurants. The interface evokes candlelight, dark wood, crisp linen, and brushed copper—calm, confident, and unhurried. Unlike high-volume food-delivery apps, DinePlus avoids loud promotional clutter, neon badges, and dense grids. Every screen centers on generous breathing room, tactile surfaces, editorial serif moments for the restaurant name and prices, and effortless thumb-reachable actions.

Dark mode is the default for dim evening dining rooms, paired with a warm, sunlit linen light mode for daytime and terrace seating. Both modes share the same component geometry, typographic hierarchy, and restrained motion language.

## Colors

The palette anchors on deep espresso-charcoal (`#121110`) and warm alabaster linen (`#FBF7F2`), accented exclusively by burnt orange (`#C94A12`) for primary actions and soft copper (`#E08A4F`) for highlights, dividers, and editorial accents. Status hues are reserved strictly for live kitchen, service, and payment states.

- **Primary (`#C94A12`):** Reserved for primary calls to action (Place order, Add to order, Confirm payment) and the floating voice mic trigger.
- **Secondary / Copper (`#E08A4F`):** Used for active highlights, subtle metallic icons, empty-state line art, and warm editorial accents.
- **Surfaces:** Step outward cleanly from background (`#121110` dark / `#FBF7F2` light) to card surface (`#1C1A18` dark / `#FFFFFF` light) to elevated sheets and bars (`#25221F` dark / `#F4EEE6` light).
- **Hairline Borders:** Use 1px translucent warm borders (`rgba(255, 240, 220, 0.08)` in dark mode, `rgba(40, 25, 10, 0.08)` in light mode) instead of heavy drop shadows.

```yaml
colors:
  primary: "#C94A12"
  on-primary: "#FFFFFF"
  secondary: "#E08A4F"
  on-secondary: "#121110"
  pending: "#E3A02B"
  on-pending: "#121110"
  acknowledged: "#4C8DF6"
  on-acknowledged: "#282828"
  success: "#3FA46A"
  on-success: "#2B2B2B"
  error: "#D8503F"
  on-error: "#141414"
  light:
    background: "#FBF7F2"
    surface: "#FFFFFF"
    surface-elevated: "#F4EEE6"
    on-surface: "#2A1E14"
    on-surface-muted: "#6E5D4F"
    border: "#E8DFD5"
  dark:
    background: "#121110"
    surface: "#1C1A18"
    surface-elevated: "#25221F"
    on-surface: "#F6EEE3"
    on-surface-muted: "#B5A99B"
    border: "#2E2A26"
```

## Typography

DinePlus pairs **Playfair Display** for editorial warmth (restaurant name, section headings, and hero prices) with **Plus Jakarta Sans** for crisp, legible UI controls and descriptions, and **JetBrains Mono** for order IDs, countdown timers, and UPI references. Body copy never drops below `14px` to remain effortlessly readable in dim dining rooms.

Use inline Lucide-style outline `<svg>` icons with a uniform `1.75px` stroke width (`stroke-width="1.75"`, `stroke-linecap="round"`, `stroke-linejoin="round"`). Do not load icon fonts or use emojis as UI icons.

```yaml
typography:
  display-lg:
    fontFamily: "Playfair Display"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.3px
  headline-lg:
    fontFamily: "Playfair Display"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.1px
  body-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.3px
```

## Layout & Spacing

Designed for a `390x844` mobile viewport on an `8px` spatial grid with `20px` horizontal screen padding. All interactive targets (buttons, chips, steppers, tab items) maintain a minimum `48px` touch target height or hit area. Floating bottom navigation and sticky order bars reserve matching bottom scroll padding (`120px`) so no content is ever obscured.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  page-margin: 20px
  section: 32px
  touch-min: 48px
```

## Elevation & Depth

Hierarchy is established through tonal surface stepping and thin `1px` warm borders rather than heavy shadows. Floating navigation chrome (the glass-style bottom tab bar, sticky order summary bar, and 72px voice mic button) uses subtle backdrop blur (`backdrop-blur-md`) paired with soft layered ambient shadows (`0 12px 32px rgba(0,0,0,0.45)` in dark mode, `0 12px 32px rgba(42,30,20,0.08)` in light mode) and a delicate top highlight. Hero surfaces feature a subtle warm radial gradient from `#25221F` to `#1C1A18` (dark) or `#FFFFFF` to `#F4EEE6` (light).

## Shapes

Corners are generous and tactile, softening every surface without feeling bubbly: `20px` on cards and bottom sheets, `16px` on primary and secondary buttons, `12px` on filter chips and status badges, and `9999px` pill indicators for active navigation tabs and table status pills.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Motion is calm, tactile, and unhurried (`200ms–300ms`). Interactive presses settle within `200ms ease-out`, add-to-cart actions use a subtle spring curve without overshoot bounce, live kitchen status indicators pulse gently, and loading placeholders use a soft horizontal shimmer. No noisy or looping decorative animations.

```yaml
motion:
  state-change:
    duration: 200ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
  cart-spring:
    duration: 300ms
    delay: 0ms
    timingFunction: cubic-bezier(0.34, 1.56, 0.64, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Warm, gracious, and concise—like a seasoned maître d' who respects the guest's evening. Never robotic, never overly casual or promotional.
- **Capitalisation:** Sentence case for all buttons, chips, and headings; Title Case only for dish names and proper nouns.
- **Terminology:** Use "Order" (not "Cart" or "Bag"), "Guest" (not "User"), "Table 05 · Indoor Salon", "Cellar" (not "Drinks"), and "Service" (not "Help").
- **Action labels:** Clear verb phrases ("Add to order · ₹344", "Place order", "Summon Sommelier", "I Have Paid").
- **Empty & error states:** Always pair a calm, reassuring message with a concrete next action and never use discount or reward copy on feedback prompts.
- **Numbers & currency:** Format Indian Rupees as `₹1,240` with `tabular-nums`, and timers as `02:48` in monospace.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Avatar** → `@components/avatar.html` — `avatar-image`, `avatar-editable`
- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Banner** → `@components/banner.html` — `banner-info`, `banner-with-action`, `banner-dismissible`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
- **Skeleton** → `@components/skeleton.html` — `skeleton-text`, `skeleton-card`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Toast** → `@components/toast.html` — `toast-success`
