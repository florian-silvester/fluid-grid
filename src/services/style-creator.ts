// src/style-creator.ts
// Logic for creating Figma Text Styles from the generated TypographySystem.

import { TypographyStyle, TypographySystem, FontInfo } from '../core/types';
import { INTER_REGULAR } from '../core/constants';
import { getDisplayName, getDisplayNameWithConvention, applyTextStyleToNode } from './utils'; // Assuming applyTextStyleToNode might be useful here too, or similar logic

type RoundingSettings = { roundingGridSize?: number; lineHeightUnit?: 'percent' | 'px' };

function computeRoundedStyle(style: TypographyStyle, settings: RoundingSettings): { size: number; lineHeightPercent: number; letterSpacingPercent: number } {
    const grid = settings.roundingGridSize ?? 0;
    const sizePx = Math.round(style.size);

    // Line height rounding based on unit
    let lhPercent: number;
    if ((settings.lineHeightUnit || 'percent') === 'px') {
        const lhPxRaw = (style.lineHeight ?? 1.2) * sizePx;
        const lhPx = grid > 0 ? Math.round(lhPxRaw / grid) * grid : Math.round(lhPxRaw);
        lhPercent = Math.round((lhPx / sizePx) * 100);
    } else {
        const rawPercent = (style.lineHeight ?? 1.2) * 100;
        lhPercent = Math.round(rawPercent);
    }

    // Letter spacing in 0.25 steps
    const ls = style.letterSpacing ?? 0;
    const lsRounded = Math.round(ls / 0.25) * 0.25;

    return { size: sizePx, lineHeightPercent: lhPercent, letterSpacingPercent: lsRounded };
}

export async function createFigmaTextStyles(
    typeSystem: TypographySystem,
    globalSelectedStyle: string,
    activeMode: 'desktop' | 'mobile',
    availableFontsList: FontInfo[], // Added parameter
    namingConvention?: string, // NEW: Add naming convention parameter
    roundingSettings?: RoundingSettings
): Promise<void> { // Returns void as it interacts with Figma API directly
    console.log(`[style-creator] CREATE_STYLES received for mode: ${activeMode}`);
    console.log('[style-creator] TypeSystem: ', JSON.stringify(typeSystem, null, 2));
    console.log('[style-creator] Selected Style: ', globalSelectedStyle);

    try {
        const uniqueStylesMap = new Map<string, [string, TypographyStyle]>();
        Object.entries(typeSystem).forEach(([name, style]) => {
             if (name.toLowerCase() === 'displayx8') { return; } // Exclude decorative
             if (!uniqueStylesMap.has(name)) {
                 uniqueStylesMap.set(name, [name, style]);
             }
         });

        let defaultFontFamily = typeSystem.textMain?.fontFamily || 'Inter';
        let defaultFontStyle = globalSelectedStyle || 'Regular';
        const defaultFont: FontName = { family: defaultFontFamily, style: defaultFontStyle };

        // Preload default and Inter fonts
        try { await figma.loadFontAsync(defaultFont); } catch (e) { console.warn(`[style-creator] Failed preload default ${defaultFont.family} ${defaultFont.style}`); }
        try { await figma.loadFontAsync(INTER_REGULAR); } catch {}

        const createdStyles = [];
        for (const [originalName, style] of Array.from(uniqueStylesMap.values())) {
            const specificFamily = style.fontFamily || defaultFontFamily;
            const specificStyleName = style.fontStyle || defaultFontStyle;
            const specificFontTarget: FontName = { family: specificFamily, style: specificStyleName };
            let fontToApply: FontName = INTER_REGULAR;

            // Try loading the specific font, fallback to default, then Inter Regular
            try {
                await figma.loadFontAsync(specificFontTarget);
                fontToApply = specificFontTarget;
            } catch (e) {
                console.warn(`[style-creator] Failed loading specific ${specificFontTarget.family} ${specificFontTarget.style}. Trying default.`);
                try {
                    await figma.loadFontAsync(defaultFont);
                    fontToApply = defaultFont;
                } catch (e2) {
                    console.warn(`[style-creator] Failed loading default ${defaultFont.family} ${defaultFont.style}. Using Inter Regular.`);
                    // Ensure Inter Regular is loaded if default fails
                    try { await figma.loadFontAsync(INTER_REGULAR); } catch {}
                    fontToApply = INTER_REGULAR;
                }
            }

            // Create grouped style name with font family + naming convention
            const namePart = style.customName?.trim() || getDisplayNameWithConvention(originalName, namingConvention || 'Default Naming');
            const modePrefix = activeMode === 'desktop' ? 'Desktop' : 'Mobile';
            const finalStyleName = `${modePrefix} / ${specificFamily} / ${namePart}`;
            console.log(`[style-creator] Determined finalStyleName for ${originalName}: "${finalStyleName}"`);

            const textStyle = figma.createTextStyle();
            textStyle.name = finalStyleName;
            console.log(`[style-creator] Set textStyle.name to: "${textStyle.name}"`);

            // Apply style properties (similar to applyTextStyleToNode but on TextStyle object)
            const rounded = computeRoundedStyle(style, roundingSettings || {});
            textStyle.fontSize = rounded.size;
            textStyle.lineHeight = { unit: 'PERCENT', value: rounded.lineHeightPercent };
            textStyle.letterSpacing = { unit: 'PERCENT', value: rounded.letterSpacingPercent };
            textStyle.fontName = fontToApply;

            let targetTextCase: TextCase = 'ORIGINAL';
            switch (style.textCase?.toLowerCase()) {
                case 'uppercase': targetTextCase = 'UPPER'; break;
                case 'lowercase': targetTextCase = 'LOWER'; break;
                case 'title case': targetTextCase = 'TITLE'; break;
            }
            if (targetTextCase !== 'ORIGINAL') {
                 try { textStyle.textCase = targetTextCase; } catch (e) { console.warn(`[style-creator] Error setting textCase ${targetTextCase} for ${originalName}: ${e}`); }
            }

            console.log(`[style-creator] Style "${finalStyleName}" prepared.`);
            createdStyles.push({ name: finalStyleName }); // Only need name for notification now
        }

        figma.notify(`${createdStyles.length} text styles created in group '${defaultFontFamily}'!`);

    } catch (error) {
      console.error('[style-creator] Error creating text styles:', error);
      figma.notify("Error creating text styles", { error: true });
    }
} 