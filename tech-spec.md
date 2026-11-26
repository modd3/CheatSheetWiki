# cheatsheet.wiki — Technical Specification

## Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| next | ^15.1 | Framework (App Router) |
| react | ^19.0 | UI library |
| react-dom | ^19.0 | React DOM renderer |
| typescript | ^5.7 | Type safety |
| tailwindcss | ^4.0 | Utility-first CSS |
| @tailwindcss/postcss | ^4.0 | PostCSS integration |
| geist | ^1.3 | Geist Sans + Geist Mono fonts |
| gsap | ^3.12 | Core animation engine (includes ScrollTrigger, SplitText — all free) |
| lenis | ^1.2 | Smooth scroll |
| kbar | ^0.1 | Command palette engine |
| framer-motion | ^11.15 | Declarative component animations (boot overlay, palette, card micro-interactions) |
| @number-flow/react | ^0.5 | Animated stat counters (slot-machine digit cascade) |
| lucide-react | ^0.469 | Icon library |
| @types/react | ^19.0 | React type definitions |
| @types/react-dom | ^19.0 | React DOM type definitions |

No additional plugins or shadcn/ui components needed — the entire UI is custom-built to match the terminal aesthetic.

## Component Inventory

### Layout Components (client)

| Component | Source | Notes |
|-----------|--------|-------|
| RootLayout | Custom | Wraps KBarProvider + ThemeProvider + SmoothScroll. Contains FOUC-prevention theme script in `<head>`. |
| Header | Custom | Compact hero bar: LogoBlock + Avatar + MetadataCluster. Used on Home and Notes. |
| ResumeHeader | Custom | Variant header for Resume page: LogoBlock + page title with `$ ` prefix + theme toggle. |
| ArticleHeader | Custom | Article page header: category badge `[ name ]`, title, metadata row, description. |
| Footer | Custom | Minimal: copyright, social links (`rss · github · twitter · mail`), theme toggle button. |
| CommandBar | Custom | Fixed bottom bar: `cd /` left, `⌘ K` right. Opens KBar on click. |
| Sidebar | Custom | 320px desktop-only column. Content varies by page (PopularPosts, LatestPhotos, MiniGuestbook, TagsCloud, Search, Stats). |
| ArticleSidebar | Custom | Fixed 200px TOC sidebar for article pages. Section links with `$ ` / `> ` prefixes. Active section highlighting via ScrollTrigger. Collapsible. |

### Page Sections (client)

| Component | Source | Notes |
|-----------|--------|-------|
| HeroSection | Custom | Header + stacked category bento grids (4 categories). Right sidebar on desktop. |
| CategorySection | Custom | `[ category ]` header + count badge + BentoGrid of 5 ArticleCards. |
| NotesPage | Custom | Header + CategoryFilterBar + grouped ArticleListRows + sidebar modules. |
| ResumePage | Custom | Centered single-column (max 680px) on blue-50 background. Name/Title, Experience, Skills, Education. |
| ArticlePage | Custom | Two-column: ArticleSidebar + scrollable article body. Reading progress bar. |

### Reusable Components

| Component | Source | Used By |
|-----------|--------|---------|
| LogoBlock | Custom | Header, ResumeHeader — `cheatsheet.wiki` with red dot. |
| MetadataCluster | Custom | Header — animated article count + word count + last-updated. |
| ArticleCard | Custom | CategorySection — 3 size variants (sm/md/lg). Contains GradientMeshThumbnail + title + metadata + description. |
| GradientMeshThumbnail | Custom | ArticleCard — seeded CSS gradient blobs with drift animation. |
| ArticleListRow | Custom | NotesPage — full-width row: red dot + title + date. |
| CategoryTab | Custom | CategoryFilterBar — pill filter button (active/inactive states). |
| TagBadge | Custom | Sidebar TagsCloud, article footer — pill with name + optional count. |
| CodeBlock | Custom | ArticlePage — terminal chrome (3 colored dots + language label) + syntax-highlighted code + copy button. |
| BracketHeader | Custom | Article sections, category headers — auto-wraps text in `[ ]` via CSS pseudo-elements. |
| PromptText | Custom | ArticleSidebar, command bar, load-more button — prefixes text with `$ ` / `> ` / `^ ` in zinc-500. |
| ThemeToggle | Custom | Footer, ResumeHeader — cycles dark → light → cream → blue. |
| ReadingProgressBar | Custom | ArticlePage — 2px fixed-top bar, `red-500` fill. |
| NumberFlowStat | Custom | MetadataCluster — wraps NumberFlow with SSR fallback and intersection trigger. |

### KBar Components (client — override KBar's default UI)

| Component | Source | Notes |
|-----------|--------|-------|
| CustomKBarProvider | Custom | Wraps kbar's KBarProvider with site-specific actions array. |
| KBarAnimator | Custom | Modal card: theme-aware bg, shadow, radius-lg, max-width 560px. |
| KBarPositioner | Custom | Backdrop overlay: semi-transparent black. |
| KBarSearch | Custom | Search input with `>` prompt prefix, Geist Mono 14px. |
| KBarResults | Custom | Scrollable list: 44px rows with icon + label + keycap shortcut badges. Active row: `red-50` bg + `red-500` left border. |

### Animation Components (client)

| Component | Source | Notes |
|-----------|--------|-------|
| BootOverlay | Custom | Full-viewport overlay with TerminalTypewriter ("booting...") + cursor blink + fade-out. Controls page entrance stagger sequence. |
| TerminalTypewriter | Custom | Reusable: splits text into character spans, GSAP staggered opacity reveal, blinking cursor. Used in BootOverlay, PromptText elements. |
| ScrollReveal | Custom | Wrapper using GSAP ScrollTrigger: fade + translateY entrance with configurable stagger. Applied to sections, cards, list rows. |
| SmoothScroll | Custom | Lenis init + GSAP ScrollTrigger bridge. See detailed logic below. |

## Animation Implementation

| Animation | Library | Implementation Approach | Complexity |
|-----------|---------|------------------------|------------|
| Boot sequence — typewriter "booting..." | GSAP + SplitText | SplitText splits into chars, stagger opacity 30ms/char, onComplete triggers cursor blink (CSS keyframes), then overlay fade-out 400ms. | Medium |
| Boot sequence — page entrance stagger | GSAP timeline | Chained timeline: overlay fade → header fadeIn + translateY(-10→0) 300ms → sections stagger 100ms each (opacity+translateY 20→0, 400ms) → cards stagger 50ms (opacity+translateY 10→0, 300ms). All power2.out. | Medium |
| Terminal Typewriter | GSAP + SplitText | Reusable component: accepts text, speed, delay, cursorColor. SplitText → stagger char opacity → CSS cursor blink loop. Exported for use in PromptText and boot screen. | Medium |
| Smooth scrolling | Lenis | Lenis instance with lerp 0.1, smoothWheel true. Connected to GSAP ScrollTrigger via ticker bridge. Destroyed on unmount. | Low |
| Card scroll-triggered entrance | GSAP ScrollTrigger | ScrollReveal wrapper: opacity 0→1, translateY 16→0, 400ms, power2.out. Trigger at 90% viewport. Cards stagger 75ms within row. `once: true`. Applied to all ArticleCards and ArticleListRows. | Low |
| Section scroll-triggered entrance | GSAP ScrollTrigger | Same pattern: header 350ms/12px, children 400ms/16px stagger 60ms. Trigger at 85% viewport. Applied to CategorySections. | Low |
| Command palette entrance/exit | Framer Motion | AnimatePresence: backdrop opacity 0→1 200ms, card scale 0.95→1.0 + opacity 200ms ease-out. Exit: 150ms reverse. | Low |
| Card hover lift | CSS transition | `transition: transform 200ms ease, box-shadow 200ms ease`. Hover: translateY(-2px), shadow intensifies. Pure CSS — no JS animation library needed. | Low |
| Code block entrance | GSAP ScrollTrigger | Scale 0.98→1.0 + opacity 0→1, 300ms, power2.out. Trigger on viewport entry. | Low |
| Gradient mesh blob drift | CSS @keyframes | Each blob gets a unique `@keyframes drift` animation (15-25s duration, ±10% translation). Pure CSS, no JS. Generated server-side from seed. | Low |
| Stats counter (Number Flow) | @number-flow/react | NumberFlow component with 1200ms duration, triggered by IntersectionObserver (threshold 0.5). SSR: render raw number as fallback, swap to animated after mount. | Low |
| Reading progress bar | requestAnimationFrame | `scrollY / (docHeight - vpHeight) * 100%` → width%. Throttled to rAF. Pure DOM manipulation, no animation library. | Low |
| Avatar hover | CSS transition | `transition: transform 200ms ease`. Hover: `transform: scale(1.05)`. | Low |
| Theme toggle | CSS (instant) | Theme class swap on `<html>`. No CSS transition — instant snap. | Low |
| TOC active section highlight | GSAP ScrollTrigger | ScrollTrigger per section updates active TOC link to `red-500` with `>` prefix. | Low |

## State & Logic Plan

### Theme System — FOUC Prevention + 4-Mode Cycle

**Problem**: Four themes (dark/light/cream/blue) with instant class switching. Must prevent flash of wrong theme on SSR/hydration.

**Solution**: A blocking `<script>` tag in the HTML `<head>` (rendered before any CSS) reads `localStorage` and applies the theme class to `<html>` immediately. This runs before React hydrates, so the first paint has the correct theme.

**State**: Theme is NOT stored in React state for the initial class application — it's read from localStorage by the inline script. The React ThemeProvider reads the same localStorage key on mount and provides a `setTheme` function that updates both localStorage and the `<html>` class.

**Cycle**: dark → light → cream → blue → dark. Stored as string: `"dark" | "light" | "cream" | "blue"`.

**CSS Architecture**: All theme-dependent colors use CSS custom properties or Tailwind's `dark:` variants. The cream and blue themes require explicit classes (`.theme-cream`, `.theme-blue`) with their own color mappings since Tailwind only has built-in dark/light support. These are applied alongside or instead of `dark:`.

### Command Palette — KBar Actions Architecture

**Actions structure**: A flat array of Action objects (id, name, shortcut, keywords, icon, perform). Grouped visually in the results list by inserting separator actions with `section: "Navigation" | "Social" | "Theme"`.

**Shortcuts**: KBar handles focused-state shortcuts. The `⌘K` trigger requires a global `useEffect` keydown listener that calls `query.toggle()` and `e.preventDefault()`.

**Navigation actions**: Use `next/navigation`'s `router.push()` in the `perform` function. External links use `window.open(url, '_blank')`.

**Dynamic theme actions**: Theme-switching actions call the ThemeProvider's `setTheme()` directly.

### Lenis + GSAP ScrollTrigger Integration

This is a one-time bridge setup in the SmoothScroll component:

1. Initialize Lenis with `lerp: 0.1`, `smoothWheel: true`
2. On Lenis scroll events: call `ScrollTrigger.update()`
3. Add to GSAP ticker: `gsap.ticker.add((time) => lenis.raf(time * 1000))`
4. Disable lag smoothing: `gsap.ticker.lagSmoothing(0)`
5. On unmount: remove ticker callback, destroy Lenis instance

This replaces native scroll with Lenis smooth scroll while keeping all ScrollTrigger-based animations (scroll reveals, TOC tracking) in sync.

### Card Gradient Mesh — Deterministic Seeded Generation

**Algorithm**: Hash the article ID string to a numeric seed. Use a simple LCG (linear congruential generator) seeded with that value to produce pseudo-random numbers deterministically. Generate 4 blobs with x, y, size, colorIndex, opacity from the LCG sequence.

**Execution**: Runs in a utility function (`generateMeshBlobs(articleId: string)`) that returns blob parameters. This function is pure and runs identically on server and client. The CSS drift animations are client-only (applied via inline style or CSS class), but the static blob layout is correct from the first server render.

**Color darkening for dark mode**: Each blob color hex is darkened by 20% when the dark theme is active. This is done at render time, not in the generator.

### Boot Overlay — Entrance Orchestration

The boot overlay controls the entire page load sequence:

1. On mount: overlay visible, opacity 1, covers full viewport
2. TerminalTypewriter plays "booting..." → cursor blinks
3. After blink: overlay fades out (GSAP opacity 1→0, 400ms)
4. `onFadeComplete` callback triggers the staggered page entrance timeline
5. After entrance timeline finishes: overlay unmounts (removed from DOM)

This component must be in the root layout and only render on the first page load (tracked via a `hasBooted` ref). On client-side navigation (Next.js), the boot overlay does not reappear.

## Other Key Decisions

### No shadcn/ui

The terminal aesthetic requires fully custom components with extreme size restraint (only 6 font sizes site-wide). shadcn's default styling would require more overriding than building from scratch. All components are custom Tailwind.

### Font Loading via geist Package

Use `geist/font/sans` and `geist/font/mono` imports with `next/font/local` integration. Apply CSS variables `--font-sans` and `--font-mono` to the `:root`. These map to the `fontFamily` tokens in Tailwind config.

### CSS Grid for Bento Layouts

The asymmetric 2-column bento grids use CSS `grid-template-areas` with `grid-template-columns: 3fr 2fr` (and swapped for the second row). This is pure CSS — no JS layout calculation needed. Responsive breakpoints collapse to single-column.

### Code Blocks — Always Dark

Code block backgrounds are always `zinc-950` regardless of the active theme. This is a deliberate design choice (code is a "terminal window"). The syntax highlighting palette is custom and fixed — no need for a theme-aware highlight library. Use a lightweight syntax highlighter (e.g., `prismjs` or `shiki`) with a custom theme JSON matching the defined token colors.

### KBar vs. Custom Command Palette

KBar is used for its keyboard shortcut handling, action registration, and focus management. The entire UI is overridden — no default KBar styles are used. This provides the functionality of a command palette with full control over the terminal aesthetic.
