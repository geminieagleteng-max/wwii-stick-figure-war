# Icon & Visual Standard Rule (圖示與視覺規範)

All HTML UI elements, buttons, HUD status bars, tabs, cards, badges, and data labels MUST strictly follow these 3 standards:

1. **Zero Unicode Emoji in HTML UI**: Never use Unicode Emoji (e.g., `💰`, `⚔️`, `⚙️`, `🎖️`, `🛡️`, `🔥`, `🗺️`) inside HTML UI elements, buttons, status bars, or data labels.
2. **Unified Monochrome Stroke-Based SVG**: Every small UI icon MUST be a monochrome stroke-based SVG (`fill="none"`, `stroke="currentColor"`, `stroke-width="1.75"`, `stroke-linecap="round"`, `stroke-linejoin="round"`, `viewBox="0 0 24 24"`) inheriting the parent CSS `currentColor` (such as antique brass `#D4AF37` or parchment tones).
3. **Centralized Lucide-Style Icon Registry**: Always use `src/icons.js` (`window.WWIIStick.icon(name, size)` in JS or `<span class="ui-ico" data-ico="name"></span>` in HTML) following Lucide Icons / Game-Icons.net vector path conventions so stroke thickness and visual style stay 100% consistent across the entire app.
