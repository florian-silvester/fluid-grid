// src/preview-updater.ts
// Handles updating existing preview frames based on new settings

import { FontInfo, TypographyStyle, TypographySystem, PreviewLayoutType, PreviewLayoutHandlerParams } from '../core/types';
import {
    LAYOUT_BASE_NAMES,
    LIGHT_MODE_BACKGROUND,
    LIGHT_MODE_TEXT,
    DARK_MODE_BACKGROUND,
    DARK_MODE_TEXT,
    INTER_REGULAR,
    // MIDDLE_COLUMN_STYLE_NAMES, // Removed unused import
    // HORIZONTAL_TEXT_STYLE_NAMES, // Removed unused import
    NUMBERS_SET,
    UPPERCASE_SET,
    LOWERCASE_SET,
    SPECIAL_SET,
    // Constants needed for the weight preview update logic within this file
    ITEM_INTERNAL_SPACING,
    SPEC_FONT_SIZE,
    SPEC_COLOR
} from '../core/constants';
import { getDisplayName, getExampleText, getValidFont, applyTextStyleToNode, updateSpecsInRow, sortFontStylesNumerically } from '../services/utils';
import { getPreviewLayoutHandler } from './preview-layout-registry';

export async function updateGivenFrame(
    frame: FrameNode,
    typeSystem: TypographySystem,
    selectedStyle: string,
    showSpecLabels: boolean,
    styleVisibility: { [key: string]: boolean },
    availableStyles: string[], // Styles available for the current font family (used in weight preview)
    currentColorMode: 'light' | 'dark', // Added parameter
    availableFontsList: FontInfo[], // Added parameter
    activeMode: 'desktop' | 'mobile',
    activeScaleRatio: number, // ADDED activeScaleRatio
    namingConvention?: string, // ADDED naming convention
    showGrid?: boolean, // ADDED: Show grid overlay on individual items
    roundingGridSize?: number, // ADDED: Grid size for overlays
    lineHeightUnit?: 'percent' | 'px' // ADDED: Line height unit
) {
  console.log(`>>> BACKEND [updater]: updateGivenFrame called. Target: ${frame.name}, Labels: ${showSpecLabels}, Mode: ${activeMode}, ScaleRatio: ${activeScaleRatio}`);
  try {
    const baseFontFamily = typeSystem.textMain?.fontFamily || 'Inter';
    // const globalStyle = selectedStyle || 'Regular'; // selectedStyle is already the base/global style

    // --- Update Frame Name ---
    const nameParts = frame.name.split(' — ');
    if (nameParts.length > 0) {
        const baseName = nameParts[0];
        frame.name = `${baseName} — ${baseFontFamily}`;
    }

    // Preload fonts (minimal common fonts)
    try { await figma.loadFontAsync({ family: baseFontFamily, style: selectedStyle }); } catch (e) { console.warn(`[updater] Preload failed for ${baseFontFamily} ${selectedStyle}`); }
    try { await figma.loadFontAsync(INTER_REGULAR); } catch (e) { console.warn(`[updater] Preload failed for Inter Regular`);}

    // Determine layout type from frame name
    let determinedLayoutType: PreviewLayoutType | 'unknown' = 'unknown';
    for (const key in LAYOUT_BASE_NAMES) {
        const type = key as PreviewLayoutType;
        const handlerForType = getPreviewLayoutHandler(type);
        if (handlerForType && frame.name.startsWith(handlerForType.getBaseName())) {
            determinedLayoutType = type;
            break;
        }
    }
    console.log(`[updater] Determined layout type: ${determinedLayoutType}`);

    // Set common frame properties (e.g., background)
    const isDarkMode = currentColorMode === 'dark';
    const backgroundColor = isDarkMode ? DARK_MODE_BACKGROUND : LIGHT_MODE_BACKGROUND;
    frame.fills = [{ type: 'SOLID', color: backgroundColor }];

    const handler = getPreviewLayoutHandler(determinedLayoutType as PreviewLayoutType);

    if (handler) {
        console.log(`[updater] Using handler for layout type: ${determinedLayoutType}`);
        console.log(`[updater] 🔧 Passing namingConvention: "${namingConvention}" to layout handler`);
        const handlerParams: PreviewLayoutHandlerParams = {
            typeSystem,
            selectedStyle,
            showSpecLabels,
            styleVisibility,
            currentColorMode,
            availableFontsList,
            baseFontFamily,
            activeMode,
            activeScaleRatio,
            namingConvention,
            showGrid,
            roundingGridSize,
            lineHeightUnit
        };
        await handler.update(frame, handlerParams);
        console.log(`[PreviewUpdater] Update call to handler ${handler.getLayoutType()} completed.`);
    } else if (determinedLayoutType !== 'unknown') {
        console.warn(`[updater] Update logic not implemented or no handler registered for layout type: ${determinedLayoutType}`);
    } else {
         console.warn(`[updater] Could not determine layout type for frame: ${frame.name}. Update skipped.`);
    }

  } catch (error) {
    console.error('[updater] Error in updateGivenFrame:', error);
  }
  console.log('>>> BACKEND [updater]: updateGivenFrame finished.');
} 