---
name: Institutional Ledger
colors:
  surface: '#f7f9fb'
  surface-dim: '#d8dadc'
  surface-bright: '#f7f9fb'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f4f6'
  surface-container: '#eceef0'
  surface-container-high: '#e6e8ea'
  surface-container-highest: '#e0e3e5'
  on-surface: '#191c1e'
  on-surface-variant: '#43474e'
  inverse-surface: '#2d3133'
  inverse-on-surface: '#eff1f3'
  outline: '#74777f'
  outline-variant: '#c4c6cf'
  surface-tint: '#476083'
  primary: '#000613'
  on-primary: '#ffffff'
  primary-container: '#001f3f'
  on-primary-container: '#6f88ad'
  inverse-primary: '#afc8f0'
  secondary: '#006e0c'
  on-secondary: '#ffffff'
  secondary-container: '#8ff780'
  on-secondary-container: '#00730d'
  tertiary: '#705d00'
  on-tertiary: '#ffffff'
  tertiary-container: '#c9a900'
  on-tertiary-container: '#4c3f00'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d4e3ff'
  primary-fixed-dim: '#afc8f0'
  on-primary-fixed: '#001c3a'
  on-primary-fixed-variant: '#2f486a'
  secondary-fixed: '#92fa83'
  secondary-fixed-dim: '#77dd6a'
  on-secondary-fixed: '#002201'
  on-secondary-fixed-variant: '#005307'
  tertiary-fixed: '#ffe16d'
  tertiary-fixed-dim: '#e9c400'
  on-tertiary-fixed: '#221b00'
  on-tertiary-fixed-variant: '#544600'
  background: '#f7f9fb'
  on-background: '#191c1e'
  surface-variant: '#e0e3e5'
typography:
  headline-xl:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: 0.05em
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  container-max: 1280px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 40px
---

## Brand & Style
The design system balances the gravity of government institutions with the forward-leaning transparency of blockchain technology. It targets a diverse demographic ranging from individual landowners and real estate developers to government officials and legal auditors.

The visual style is **Corporate / Modern** with a **Glassmorphic** edge to represent transparency. It emphasizes immutability through structured grids and high-quality typography while maintaining accessibility through generous whitespace. The interface must evoke a sense of absolute security and factual clarity, avoiding "tech-hype" aesthetics in favor of a "digital utility" feel.

## Colors
The palette is rooted in stability and growth. **Deep Navy** functions as the anchor for navigation and primary actions, providing a sense of institutional authority. **Forest Green** is used for success states and land-related indicators, symbolizing the physical asset.

**Gold** is reserved for security features, verification badges, and "Source of Truth" indicators, acting as a signature of trust. The background uses a very cool-toned white to keep the interface feeling surgical and clean. Teal is used sparingly for interactive data visualizations and secondary digital triggers.

## Typography
Inter provides the core readability for the design system. Its neutral character ensures that the UI does not distract from the critical data it presents. For technical data, hashes, and plot coordinates, JetBrains Mono is introduced to provide a distinct "proof-of-record" aesthetic.

Use **headline-xl** for landing hero sections only. All dashboard titles should use **headline-md**. Labels and data entries should utilize the monospaced font to differentiate immutable system data from human-inputted text.

## Layout & Spacing
The system utilizes a 12-column **fixed grid** for desktop and a 4-column fluid grid for mobile. Layouts are strictly aligned to an 8px baseline rhythm to ensure mathematical precision.

Information density should be kept moderate. Critical land documents and verification steps require high vertical padding (64px+) to prevent user error. Sidebars are fixed at 280px to allow the central content area to remain the focus for data review and map interactions.

## Elevation & Depth
Depth is used to represent the layers of verification. This design system avoids heavy, dark shadows, opting instead for **Tonal Layers** combined with **Ambient Shadows**.

1.  **Level 0 (Surface):** The main background (#F8FAFC).
2.  **Level 1 (Cards/Panels):** Pure white background with a 1px border (#E2E8F0) and a subtle 4px blur shadow at 5% opacity.
3.  **Level 2 (Modals/Active States):** Increased shadow depth (12px blur) with a slight Navy tint to the shadow to suggest the weight of the institution.
4.  **Glassmorphism:** Applied to top navigation bars and filter overlays using a 12px backdrop blur and 80% opacity white fill to maintain context of the underlying map or data grid.

## Shapes
A **Rounded** language is applied to soften the institutional feel, making the technology appear more approachable. Standard containers and cards use a 1rem (16px) radius. Interactive elements like buttons and input fields use a 0.5rem (8px) radius to maintain a sharper, more functional appearance than the outer layout containers. 

Pill shapes are reserved strictly for status indicators (e.g., "Verified," "Pending") to differentiate them from actionable buttons.

## Components
- **Buttons:** Primary buttons are Solid Deep Navy with white text. Success actions use Forest Green. All buttons have a subtle 1px top-inner highlight to create a "pressed" look.
- **Verification Chips:** These use the Gold accent color with JetBrains Mono text. They should have a slight "glow" effect (soft yellow outer shadow) to signify a verified state.
- **Input Fields:** Use a light grey fill (#F1F5F9) with no border until focused. Upon focus, they transition to a white fill with a 2px Deep Navy border.
- **Land Cards:** These are the primary data container. They must feature a 16px corner radius, a 1px light border, and a dedicated header area for plot IDs in monospaced font.
- **Blockchain Timelines:** A custom vertical list component with a solid 2px Navy line connecting "Blocks" of land history. Each node on the timeline uses a Green checkmark icon for verified events.
- **Status Indicators:** Use a traffic light system (Green, Amber, Red) but with highly desaturated backgrounds and high-contrast foreground text to ensure accessibility and professional tone.