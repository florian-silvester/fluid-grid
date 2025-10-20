import {
    FontInfo,
    PreviewLayout,
    PreviewLayoutHandlerParams,
    PreviewLayoutType,
    TypographyStyle,
    TypographySystem,
    PreviewCreateResult
} from '../../core/types';
import {
    FRAME_CORNER_RADIUS,
    LIGHT_MODE_BACKGROUND,
    LIGHT_MODE_TEXT,
    DARK_MODE_BACKGROUND,
    DARK_MODE_TEXT,
    INTER_REGULAR,
    NUMBERS_SET,
    UPPERCASE_SET,
    LOWERCASE_SET,
    SPECIAL_SET,
    LAYOUT_BASE_NAMES, // Will use this for getBaseName
    SPEC_FONT_SIZE, // Needed for updateSpecsInRow, which is used by the update method
    SPEC_COLOR, // Needed for updateSpecsInRow
    TYPOGRAPHY_SCALE_POINTS, // For calculating decorative text size
    TYPOGRAPHY_SCALE_ORDER,
    STYLE_KEYS,
    FIGMA_NODE_NAMES
} from '../../core/constants';
import { getExampleText, getValidFont, applyTextStyleToNode, updateSpecsInRow, getDisplayNameWithConvention, renameNodesForConvention } from '../../services/utils';
import { createStyleItem } from './layout-utils'; // Assuming layout-utils.ts will be kept or its functions moved

// Constants from original createFluidGridCompactPreviewFrame
const BASE_CHARACTER_MULTIPLIER = 27;
const LINE_LENGTH_ADJUSTMENT_FACTOR = 0.2;

// Constants from original _updateFluidGridCompactLayout (within preview-updater.ts)
const UPDATER_BASE_CHARACTER_MULTIPLIER = 27;
const UPDATER_LINE_LENGTH_ADJUSTMENT_FACTOR = 0.2;

// Helper function to apply layout grid to item containers
const applyLayoutGridToItem = (itemContainer: FrameNode, showGrid: boolean, gridSize: number) => {
    if (!showGrid || gridSize === 0) {
        itemContainer.layoutGrids = [];
        return;
    }

    // Apply Figma ROWS grid based on user's exact specs from screenshot
    // Type: Bottom, Height: 4px, Count: Auto, Offset: 0, Gutter: 0
    itemContainer.layoutGrids = [{
        pattern: 'ROWS' as const,
        alignment: 'MAX' as const, // "Bottom" in the UI
        gutterSize: 0, // Gutter spacing between rows
        offset: 0, // Distance from edges
        count: Infinity, // "Auto" in the UI
        sectionSize: gridSize, // Height of each row (2px or 4px)
        visible: true,
        color: { r: 1, g: 0, b: 0, a: 0.1 } // Red color with 10% opacity like in screenshot
    }];
};

// Helper function to find largest visible style overall (both headings and text)
const getLargestVisibleStyle = (typeSystem: TypographySystem, styleVisibility?: { [key: string]: boolean }) => {
    // Check all styles ordered largest to smallest: display, h1, h2, h3, h4, h5, h6, textLarge, textMain, textSmall, micro
    const allStylesOrderedBySize = [
        ...TYPOGRAPHY_SCALE_ORDER.HEADINGS,
        ...TYPOGRAPHY_SCALE_ORDER.TEXT_STYLES
    ];
    
    for (const styleKey of allStylesOrderedBySize) {
        const style = typeSystem[styleKey as keyof TypographySystem];
        const isVisible = !styleVisibility || styleVisibility[styleKey] !== false;
        if (style && isVisible) {
            return { key: styleKey, style };
        }
    }
    // Fallback to display if no styles are visible
    return { key: STYLE_KEYS.DISPLAY, style: typeSystem[STYLE_KEYS.DISPLAY] };
};

// Helper function to find largest visible heading style (kept for backward compatibility if needed)
const getLargestVisibleHeadingStyle = (typeSystem: TypographySystem, styleVisibility?: { [key: string]: boolean }) => {
    // Headings are ordered largest to smallest: display, h1, h2, h3, h4, h5, h6
    for (const headingKey of TYPOGRAPHY_SCALE_ORDER.HEADINGS) {
        const style = typeSystem[headingKey as keyof TypographySystem];
        const isVisible = !styleVisibility || styleVisibility[headingKey] !== false;
        if (style && isVisible) {
            return { key: headingKey, style };
        }
    }
    // Fallback to display if no headings are visible
    return { key: STYLE_KEYS.DISPLAY, style: typeSystem[STYLE_KEYS.DISPLAY] };
};

// Helper function to find largest visible text style (kept for backward compatibility if needed)
const getLargestVisibleTextStyle = (typeSystem: TypographySystem, styleVisibility?: { [key: string]: boolean }) => {
    // Text styles are ordered largest to smallest: textLarge, textMain, textSmall, micro
    for (const textKey of TYPOGRAPHY_SCALE_ORDER.TEXT_STYLES) {
        const style = typeSystem[textKey as keyof TypographySystem];
        const isVisible = !styleVisibility || styleVisibility[textKey] !== false;
        if (style && isVisible) {
            return { key: textKey, style };
        }
    }
    // Fallback to textMain if no text styles are visible
    return { key: STYLE_KEYS.TEXT_MAIN, style: typeSystem[STYLE_KEYS.TEXT_MAIN] };
};

export class FluidGridCompactLayout implements PreviewLayout {
    getLayoutType(): PreviewLayoutType {
        return 'specimenCompact';
    }

    getBaseName(): string {
        return 'Specimen';
    }

    async create(params: PreviewLayoutHandlerParams): Promise<PreviewCreateResult | null> {
        const {
            typeSystem,
            selectedStyle, // This is baseFontStyle in new parlance
            showSpecLabels,
            currentColorMode,
            availableFontsList,
            baseFontFamily, // mainFamily in old func
            // baseFontStyle, // selectedStyle in old func, now directly used
            activeScaleRatio,
            newX, // targetX in old func
            namingConvention,
            showGrid = false, // ADDED: Default to false if not provided
            roundingGridSize = 0, // ADDED: Default to 0 if not provided
            lineHeightUnit = 'percent', // ADDED: Default to percent if not provided
            secondaryFontFamily, // ADDED: For secondary font integration
            secondaryFontStyle // ADDED: For secondary font integration
        } = params;

        const nodeMap = new Map<string, string[]>();

        console.log(`[SpecimenCompactLayout.create] Start. ScaleRatio: ${activeScaleRatio}`);
        console.log('[SpecimenCompactLayout.create] 🎯 params.styleVisibility status:', !!params.styleVisibility);
        console.log('[SpecimenCompactLayout.create] 🔍 styleVisibility content:', params.styleVisibility);
        try {
            // --- Determine Main Font ---
            // const mainFamily = typeSystem.textMain?.fontFamily || 'Inter'; // Now baseFontFamily
            // const globalStyle = selectedStyle || 'Regular'; // Now selectedStyle (baseFontStyle)
            const globalFont: FontName = { family: baseFontFamily, style: selectedStyle };
            const fontsToLoad = new Set<FontName>();
            fontsToLoad.add(globalFont);
            fontsToLoad.add(INTER_REGULAR);

            const stylesToCheck = TYPOGRAPHY_SCALE_ORDER.ALL_STYLES;
            stylesToCheck.forEach((styleNameKey: keyof TypographySystem) => {
                const style = typeSystem[styleNameKey];
                if (style) {
                    const family = style.fontFamily || baseFontFamily;
                    const styleToUse = style.fontStyle || selectedStyle;
                    fontsToLoad.add({ family: family, style: styleToUse });
                    fontsToLoad.add({ family: family, style: 'Regular' }); // Ensure regular is loaded for fallbacks
                }
            });

            const fontLoadPromises = Array.from(fontsToLoad).map(font =>
                figma.loadFontAsync(font).catch(e => console.warn(`[SpecimenCompactLayout.create] Font load failed: ${font.family} ${font.style}`, e))
            );
            await Promise.all(fontLoadPromises);
            console.log('[SpecimenCompactLayout.create] Font loading complete.');

            // --- Base Frame Setup ---
            const frame = figma.createFrame();
            frame.name = this.getBaseName(); // Set to base name initially
            frame.x = newX || 0;
            frame.layoutMode = 'VERTICAL';
            frame.primaryAxisSizingMode = 'AUTO';
            frame.counterAxisSizingMode = 'AUTO';
            frame.minWidth = 1440;
            frame.primaryAxisAlignItems = 'MIN';
            frame.counterAxisAlignItems = 'CENTER';
            frame.itemSpacing = 80;
            frame.paddingTop = 64;
            frame.paddingBottom = 80;
            frame.paddingLeft = 64;
            frame.paddingRight = 64;

            const isDarkMode = currentColorMode === 'dark';
            const backgroundColor = isDarkMode ? DARK_MODE_BACKGROUND : LIGHT_MODE_BACKGROUND;
            const textColor = isDarkMode ? DARK_MODE_TEXT : LIGHT_MODE_TEXT;

            frame.fills = [{ type: 'SOLID', color: backgroundColor }];
            frame.cornerRadius = FRAME_CORNER_RADIUS;
            frame.clipsContent = false;



            // --- Top Row: Main Columns ---
            const topRowFrame = figma.createFrame();
            topRowFrame.name = "Top Content Row";
            topRowFrame.layoutMode = 'HORIZONTAL';
            topRowFrame.primaryAxisSizingMode = 'AUTO';
            topRowFrame.counterAxisSizingMode = 'AUTO';
            topRowFrame.minWidth = 1312;
            topRowFrame.minHeight = 656; // Set minimum height for consistent layout
            topRowFrame.itemSpacing = 64;
            topRowFrame.fills = [];
            topRowFrame.primaryAxisAlignItems = 'MIN';
            topRowFrame.counterAxisAlignItems = 'MIN';
            frame.appendChild(topRowFrame);
            topRowFrame.clipsContent = false;

            // --- Left Column (Headings) ---
            const leftColumnFrame = figma.createFrame();
            leftColumnFrame.name = "Left Column (Headings)";
            leftColumnFrame.layoutMode = 'VERTICAL';
            leftColumnFrame.primaryAxisSizingMode = 'AUTO';
            leftColumnFrame.counterAxisSizingMode = 'AUTO';
            leftColumnFrame.minWidth = 624;
            leftColumnFrame.itemSpacing = 48; // Changed from 64px to 48px
            leftColumnFrame.fills = [];
            topRowFrame.appendChild(leftColumnFrame);
            leftColumnFrame.clipsContent = false;

            // Generate ONE headline for all heading styles in this specimen
            const specimenHeadline = getExampleText(STYLE_KEYS.DISPLAY); // This calls localHeadline() once
            
            const headingStylesOrder = TYPOGRAPHY_SCALE_ORDER.HEADINGS;
            for (const name of headingStylesOrder) {
                const styleToUse = typeSystem[name as keyof TypographySystem];
                if (styleToUse) {
                    const family = styleToUse.fontFamily || baseFontFamily;
                    const styleNameForFont = styleToUse.fontStyle || selectedStyle;
                    const fontForStyle = getValidFont(family, styleNameForFont, availableFontsList);
                    const headingItem = await createStyleItem(name as string, styleToUse, specimenHeadline, fontForStyle.family, fontForStyle.style, showSpecLabels, textColor, availableFontsList, currentColorMode, namingConvention, lineHeightUnit);
                    
                    // Apply layout grid to heading item
                    applyLayoutGridToItem(headingItem, showGrid, roundingGridSize);
                    
                    // Handle visibility for entire item container
                    console.log(`[SpecimenCompactLayout.create] 🔍 Checking visibility for "${name}": styleVisibility[${name}] = ${params.styleVisibility?.[name as string]}`);
                    if (params.styleVisibility && params.styleVisibility[name as string] !== undefined) {
                        const isVisible = params.styleVisibility[name as string];
                        console.log(`[SpecimenCompactLayout.create] 🔍 "${name}" visibility decision: ${isVisible}`);
                        
                        if (isVisible) {
                            // Show: immediate restore entire item
                            headingItem.opacity = 1;
                            headingItem.visible = true;
                        } else {
                            // Hide: immediate collapse entire item
                            headingItem.opacity = 0;
                            headingItem.visible = false; // Collapses height in auto layout
                            console.log(`[SpecimenCompactLayout.create] ✅ HIDDEN heading: ${name}`);
                        }
                    } else {
                        console.log(`[SpecimenCompactLayout.create] 🔍 "${name}" defaulting to visible (no visibility data or undefined)`);
                        headingItem.opacity = 1;
                        headingItem.visible = true;
                    }
                    
                    const textNode = headingItem.children.find(n => n.type === 'TEXT') as TextNode | undefined;
                    if (textNode) {
                        nodeMap.set(name as string, [textNode.id]);
                    }

                    leftColumnFrame.appendChild(headingItem);
                }
            }

            // --- Right Column (Text Examples) ---
            const rightColumnFrame = figma.createFrame();
            rightColumnFrame.name = "Right Column (Text)";
            rightColumnFrame.layoutMode = 'VERTICAL';
            rightColumnFrame.primaryAxisSizingMode = 'AUTO';
            rightColumnFrame.counterAxisSizingMode = 'AUTO';
            rightColumnFrame.minWidth = 624;
            rightColumnFrame.itemSpacing = 48; // Changed from 24px to 48px
            rightColumnFrame.fills = [];
            topRowFrame.appendChild(rightColumnFrame);
            rightColumnFrame.clipsContent = false;

            const textExampleGroups: { text: keyof TypographySystem }[] = [
                { text: STYLE_KEYS.MICRO }, { text: STYLE_KEYS.TEXT_SMALL }, { text: STYLE_KEYS.TEXT_MAIN }, { text: STYLE_KEYS.TEXT_LARGE },
            ];

            for (const group of textExampleGroups) {
                const textStyle = typeSystem[group.text];
                if (textStyle) {
                    const textFamily = textStyle.fontFamily || baseFontFamily;
                    const textFontStyleName = textStyle.fontStyle || selectedStyle;
                    const textFont = getValidFont(textFamily, textFontStyleName, availableFontsList);
                    const exampleStringToUse = getExampleText(group.text as string);
                    const textItemContainer = await createStyleItem(group.text as string, textStyle, exampleStringToUse, textFont.family, textFont.style, showSpecLabels, textColor, availableFontsList, currentColorMode, namingConvention, lineHeightUnit);
                    
                    // Apply layout grid to text item
                    applyLayoutGridToItem(textItemContainer, showGrid, roundingGridSize);
                    
                    // Handle visibility for entire text item container
                    if (params.styleVisibility && params.styleVisibility[group.text as string] !== undefined) {
                        const isVisible = params.styleVisibility[group.text as string];
                        
                        if (isVisible) {
                            // Show: immediate restore entire item
                            textItemContainer.opacity = 1;
                            textItemContainer.visible = true;
                        } else {
                            // Hide: immediate collapse entire item
                            textItemContainer.opacity = 0;
                            textItemContainer.visible = false; // Collapses height in auto layout
                        }
                    } else {
                        textItemContainer.opacity = 1;
                        textItemContainer.visible = true;
                    }
                    
                    const textNode = textItemContainer.children.find(n => n.type === 'TEXT' && n.name.startsWith(FIGMA_NODE_NAMES.EXAMPLE_TEXT_PREFIX)) as TextNode | undefined;

                    if (textNode) {
                         nodeMap.set(group.text as string, [textNode.id]);
                    }

                    if (textNode && (group.text === STYLE_KEYS.TEXT_LARGE || group.text === STYLE_KEYS.TEXT_MAIN || group.text === STYLE_KEYS.TEXT_SMALL || group.text === STYLE_KEYS.MICRO)) {
                        let dynamicMultiplier = BASE_CHARACTER_MULTIPLIER;
                        const textMainSize = typeSystem[STYLE_KEYS.TEXT_MAIN]?.size;

                        if (textMainSize && textMainSize > 0 && textStyle.size > 0) {
                            const sizeRatio = textStyle.size / textMainSize;
                            dynamicMultiplier = BASE_CHARACTER_MULTIPLIER * Math.pow(sizeRatio, -LINE_LENGTH_ADJUSTMENT_FACTOR);
                            dynamicMultiplier = Math.max(BASE_CHARACTER_MULTIPLIER * 0.7, Math.min(dynamicMultiplier, BASE_CHARACTER_MULTIPLIER * 1.3));
                        }
                        
                        let desiredWidth = Math.round(textStyle.size * dynamicMultiplier);
                        desiredWidth = Math.max(200, Math.min(desiredWidth, 800));
                        
                        try {
                            textNode.maxWidth = desiredWidth;
                        } catch (e) {
                            console.warn(`[SpecimenCompactLayout.create] Failed to set maxWidth on ${textNode.name}: ${e}.`);
                        }
                    }
                    
                    // Width behavior - apply directly to textItemContainer since no wrapper
                    if (group.text === STYLE_KEYS.TEXT_LARGE) {
                        textItemContainer.counterAxisSizingMode = 'AUTO';
                        textItemContainer.minWidth = 624; 
                    } else { 
                        textItemContainer.counterAxisSizingMode = 'FIXED'; 
                        textItemContainer.layoutAlign = 'STRETCH'; 
                    }
                    
                    // Add directly to right column (no wrapper)
                    rightColumnFrame.appendChild(textItemContainer);
                }
            }

            // --- Bottom Row: Duplicate of Main Columns ---
            const bottomRowFrame = figma.createFrame();
            bottomRowFrame.name = "Bottom Content Row";
            bottomRowFrame.layoutMode = 'HORIZONTAL';
            bottomRowFrame.primaryAxisSizingMode = 'AUTO';
            bottomRowFrame.counterAxisSizingMode = 'AUTO';
            bottomRowFrame.minWidth = 1312;
            bottomRowFrame.itemSpacing = 64;
            bottomRowFrame.fills = [];
            bottomRowFrame.primaryAxisAlignItems = 'MIN';
            bottomRowFrame.counterAxisAlignItems = 'MIN';
            frame.appendChild(bottomRowFrame);
            bottomRowFrame.clipsContent = false;

            // --- Bottom Left Column (Headings) ---
            const bottomLeftColumnFrame = figma.createFrame();
            bottomLeftColumnFrame.name = "Left Column (Headings)";
            bottomLeftColumnFrame.layoutMode = 'VERTICAL';
            bottomLeftColumnFrame.primaryAxisSizingMode = 'AUTO';
            bottomLeftColumnFrame.counterAxisSizingMode = 'AUTO';
            bottomLeftColumnFrame.minWidth = 624;
            bottomLeftColumnFrame.itemSpacing = 48; // Changed from 64px to 48px
            bottomLeftColumnFrame.fills = [];
            bottomRowFrame.appendChild(bottomLeftColumnFrame);
            bottomLeftColumnFrame.clipsContent = false;

            // Use largest visible style overall for decorative sample (both headings and text)
            const largestVisibleStyle = getLargestVisibleStyle(typeSystem, params.styleVisibility);
            if (largestVisibleStyle.style) {
                // 🎯 FIX: Use main section secondary font settings, not grid overrides
                const family = secondaryFontFamily || baseFontFamily;
                const styleNameForFont = secondaryFontStyle || selectedStyle;
                const fontForStyle = getValidFont(family, styleNameForFont, availableFontsList);
                // 🎯 FIX: Create clean decorative style with only size, ignore grid font/case overrides
                const decorativeHeadingStyle = {
                    size: largestVisibleStyle.style.size, // Only use the size from largest visible
                    fontFamily: fontForStyle.family, // Use main section secondary font
                    fontStyle: fontForStyle.style,   // Use main section secondary weight
                    lineHeight: largestVisibleStyle.style.lineHeight, // Keep line height
                    letterSpacing: largestVisibleStyle.style.letterSpacing, // Keep letter spacing
                    // Explicitly exclude textCase to keep "Aa" as "Aa"
                };
                const h0Item = await createStyleItem("Headings", decorativeHeadingStyle, "Aa", fontForStyle.family, fontForStyle.style, showSpecLabels, textColor, availableFontsList, currentColorMode, namingConvention, lineHeightUnit);
                
                // Update Style Label to show font name and modify specs for bottom row
                if (showSpecLabels) {
                    const labelSpecsRow = h0Item.children.find(n => n.name.startsWith('LabelSpecs')) as FrameNode | undefined;
                    if (labelSpecsRow) {
                        const styleLabel = labelSpecsRow.children.find(n => n.name === 'Style Label') as TextNode | undefined;
                        if (styleLabel) {
                            styleLabel.characters = fontForStyle.family;
                        }
                        
                        // Change Size Spec to Weight Spec and remove LineHeight and LetterSpacing specs
                        const sizeSpec = labelSpecsRow.children.find(n => n.name.includes('Size Spec')) as TextNode | undefined;
                        const lineHeightSpec = labelSpecsRow.children.find(n => n.name.includes('LineHeight Spec')) as TextNode | undefined;
                        const letterSpacingSpec = labelSpecsRow.children.find(n => n.name.includes('LetterSpacing Spec')) as TextNode | undefined;
                        
                        if (sizeSpec) {
                            sizeSpec.name = "Weight Spec - Headings";
                            sizeSpec.characters = fontForStyle.style;
                            // Remove fixed width constraint for Weight Spec
                            sizeSpec.textAutoResize = 'WIDTH_AND_HEIGHT';
                            sizeSpec.layoutAlign = 'INHERIT';
                        }
                        if (lineHeightSpec) {
                            lineHeightSpec.remove();
                        }
                        if (letterSpacingSpec) {
                            letterSpacingSpec.remove();
                        }
                    }
                }
                
                // Apply layout grid to heading item
                applyLayoutGridToItem(h0Item, showGrid, roundingGridSize);
                
                const textNode = h0Item.children.find(n => n.type === 'TEXT') as TextNode | undefined;
                if (textNode) {
                    // Change text node name to "Decorative Aa Headings"
                    textNode.name = "Decorative Aa Headings";
                    nodeMap.set(largestVisibleStyle.key as string, [textNode.id]);
                }

                bottomLeftColumnFrame.appendChild(h0Item);
                
                // Add character set version for headings with h6 size - use secondary font for headings
                const h6Style = typeSystem[STYLE_KEYS.H6];
                if (h6Style) {
                    // 🎯 FIX: Use main section secondary font settings, not grid overrides
                    const h6Family = secondaryFontFamily || baseFontFamily;
                    const h6StyleName = secondaryFontStyle || selectedStyle;
                    const h6Font = getValidFont(h6Family, h6StyleName, availableFontsList);
                    const characterSet = "1234567890\nABCDEFGHIJKLMNOPQRSTUVWXYZ\nabcdefghijklmnopqrstuvwxyz\n(+,.*?-{ })";
                    const headingCharSetItem = await createStyleItem("Heading Character Set", h6Style, characterSet, h6Font.family, h6Font.style, false, textColor, availableFontsList, currentColorMode, namingConvention, lineHeightUnit);
                    
                    // Apply layout grid to character set item
                    applyLayoutGridToItem(headingCharSetItem, showGrid, roundingGridSize);
                    
                    const charSetTextNode = headingCharSetItem.children.find(n => n.type === 'TEXT') as TextNode | undefined;
                    if (charSetTextNode) {
                        charSetTextNode.name = "Heading Character Set";
                        nodeMap.set("headingCharacterSet", [charSetTextNode.id]);
                    }

                    bottomLeftColumnFrame.appendChild(headingCharSetItem);
                }
            }

            // --- Bottom Right Column (Text Examples) ---
            const bottomRightColumnFrame = figma.createFrame();
            bottomRightColumnFrame.name = "Right Column (Text)";
            bottomRightColumnFrame.layoutMode = 'VERTICAL';
            bottomRightColumnFrame.primaryAxisSizingMode = 'AUTO';
            bottomRightColumnFrame.counterAxisSizingMode = 'AUTO';
            bottomRightColumnFrame.minWidth = 624;
            bottomRightColumnFrame.itemSpacing = 48; // Changed from 24px to 48px
            bottomRightColumnFrame.fills = [];
            bottomRowFrame.appendChild(bottomRightColumnFrame);
            bottomRightColumnFrame.clipsContent = false;

            // Use largest visible style overall for decorative sample (same as headings)
            const largestVisibleTextStyle = getLargestVisibleStyle(typeSystem, params.styleVisibility);
            if (largestVisibleTextStyle.style) {
                // 🎯 FIX: Use main section primary font settings, not grid overrides
                const textFamily = baseFontFamily;
                const textFontStyleName = selectedStyle;
                const textFont = getValidFont(textFamily, textFontStyleName, availableFontsList);
                // 🎯 FIX: Create clean decorative style with only size, ignore grid font/case overrides
                const decorativeTextStyle = {
                    size: largestVisibleTextStyle.style.size, // Only use the size from largest visible
                    fontFamily: textFont.family, // Use main section primary font
                    fontStyle: textFont.style,   // Use main section primary weight
                    lineHeight: largestVisibleTextStyle.style.lineHeight, // Keep line height
                    letterSpacing: largestVisibleTextStyle.style.letterSpacing, // Keep letter spacing
                    // Explicitly exclude textCase to keep "Aa" as "Aa"
                };
                const textItemContainer = await createStyleItem("Text", decorativeTextStyle, "Aa", textFont.family, textFont.style, showSpecLabels, textColor, availableFontsList, currentColorMode, namingConvention, lineHeightUnit);
                
                // Update Style Label to show font name and modify specs for bottom row
                if (showSpecLabels) {
                    const labelSpecsRow = textItemContainer.children.find(n => n.name.startsWith('LabelSpecs')) as FrameNode | undefined;
                    if (labelSpecsRow) {
                        const styleLabel = labelSpecsRow.children.find(n => n.name === 'Style Label') as TextNode | undefined;
                        if (styleLabel) {
                            styleLabel.characters = textFont.family;
                        }
                        
                        // Change Size Spec to Weight Spec and remove LineHeight and LetterSpacing specs
                        const sizeSpec = labelSpecsRow.children.find(n => n.name.includes('Size Spec')) as TextNode | undefined;
                        const lineHeightSpec = labelSpecsRow.children.find(n => n.name.includes('LineHeight Spec')) as TextNode | undefined;
                        const letterSpacingSpec = labelSpecsRow.children.find(n => n.name.includes('LetterSpacing Spec')) as TextNode | undefined;
                        
                        if (sizeSpec) {
                            sizeSpec.name = "Weight Spec - Text";
                            sizeSpec.characters = textFont.style;
                            // Remove fixed width constraint for Weight Spec
                            sizeSpec.textAutoResize = 'WIDTH_AND_HEIGHT';
                            sizeSpec.layoutAlign = 'INHERIT';
                        }
                        if (lineHeightSpec) {
                            lineHeightSpec.remove();
                        }
                        if (letterSpacingSpec) {
                            letterSpacingSpec.remove();
                        }
                    }
                }
                
                // Apply layout grid to text item
                applyLayoutGridToItem(textItemContainer, showGrid, roundingGridSize);
                
                const textNode = textItemContainer.children.find(n => n.type === 'TEXT' && n.name.startsWith(FIGMA_NODE_NAMES.EXAMPLE_TEXT_PREFIX)) as TextNode | undefined;

                if (textNode) {
                    // Change text node name to "Decorative Aa Text"
                    textNode.name = "Decorative Aa Text";
                    nodeMap.set(largestVisibleTextStyle.key as string, [textNode.id]);
                }

                // No maxWidth restrictions for display-sized text
                
                // Width behavior for display-sized text
                textItemContainer.counterAxisSizingMode = 'AUTO';
                textItemContainer.minWidth = 624; 
                
                // Add to bottom right column
                bottomRightColumnFrame.appendChild(textItemContainer);
                
                // Add character set version for text with textMain size - use primary font for text
                const textMainStyle = typeSystem[STYLE_KEYS.TEXT_MAIN];
                if (textMainStyle) {
                    // 🎯 FIX: Use main section primary font settings, not grid overrides
                    const textMainFamily = baseFontFamily;
                    const textMainStyleName = selectedStyle;
                    const textMainFont = getValidFont(textMainFamily, textMainStyleName, availableFontsList);
                    const characterSet = "1234567890\nABCDEFGHIJKLMNOPQRSTUVWXYZ\nabcdefghijklmnopqrstuvwxyz\n(+,.*?-{ })";
                    const textCharSetItem = await createStyleItem("Text Character Set", textMainStyle, characterSet, textMainFont.family, textMainFont.style, false, textColor, availableFontsList, currentColorMode, namingConvention, lineHeightUnit);
                    
                    // Apply layout grid to character set item
                    applyLayoutGridToItem(textCharSetItem, showGrid, roundingGridSize);
                    
                    const charSetTextNode = textCharSetItem.children.find(n => n.type === 'TEXT') as TextNode | undefined;
                    if (charSetTextNode) {
                        charSetTextNode.name = "Text Character Set";
                        nodeMap.set("textCharacterSet", [charSetTextNode.id]);
                    }

                    bottomRightColumnFrame.appendChild(textCharSetItem);
                }
            }



            // --- Finalize ---
            // figma.currentPage.appendChild(frame); // Appending will be handled by manager
            return { frame, nodeMap };

        } catch (error) {
            console.error('[SpecimenCompactLayout.create] Error:', error);
            figma.notify("Error creating Specimen Compact Preview. Check console.", { error: true });
            return null;
        }
    }

    async update(frame: FrameNode, params: PreviewLayoutHandlerParams): Promise<void> {
        const {
            typeSystem,
            selectedStyle, // This is baseFontStyle / globalStyle
            showSpecLabels,
            styleVisibility,
            currentColorMode,
            availableFontsList,
            baseFontFamily, // mainFamily in old func
            // baseFontStyle, // already captured as selectedStyle
            activeScaleRatio,
            showGrid = false, // ADDED: Grid overlay state
            roundingGridSize = 0, // ADDED: Grid size for overlays
            lineHeightUnit = 'percent', // ADDED: Line height unit for specs
            secondaryFontFamily, // ADDED: For secondary font integration
            secondaryFontStyle // ADDED: For secondary font integration
            // newX is not used in update
            // activeMode is not directly used by this specific layout's update logic but is part of params
        } = params;

        console.log(`[SpecimenCompactLayout.update] Applying update. Target: ${frame.name}, Labels: ${showSpecLabels}, ScaleRatio: ${activeScaleRatio}`);
        try {
            const isDarkMode = currentColorMode === 'dark';
            const textColor = isDarkMode ? DARK_MODE_TEXT : LIGHT_MODE_TEXT;
            // Background color is set by the main updater function

            const updatePromises: Promise<void>[] = [];



            // --- Update Content Columns ---
            const topRowFrame = frame.children.find(n => n.name === "Top Content Row") as FrameNode | undefined;
            const leftColumnFrame = topRowFrame?.children.find(n => n.name === "Left Column (Headings)") as FrameNode | undefined;
            const rightColumnFrame = topRowFrame?.children.find(n => n.name === "Right Column (Text)") as FrameNode | undefined;

            // Update Headings in Left Column
            if (leftColumnFrame) {
                const headingItemNodes = leftColumnFrame.children.filter(n => n.type === 'FRAME' && n.name.startsWith(FIGMA_NODE_NAMES.ITEM_PREFIX)) as FrameNode[];
                const headingItemMap = new Map(headingItemNodes?.map(node => [node.name.replace('Item - ', ''), node]));
                const headingStylesOrder = TYPOGRAPHY_SCALE_ORDER.HEADINGS;
                
                // DEBUG: Log what nodes we found and what we're looking for
                console.log(`[SpecimenCompact] 🔍 DEBUG - Found heading nodes:`, headingItemNodes.map(n => n.name));
                console.log(`[SpecimenCompact] 🔍 DEBUG - Heading map keys:`, Array.from(headingItemMap.keys()));
                console.log(`[SpecimenCompact] 🔍 DEBUG - Naming convention:`, params.namingConvention);
                
                headingStylesOrder.forEach(name => {
                    const styleToUse = typeSystem[name as keyof TypographySystem];
                    
                    // Try to find node with multiple naming conventions (robust lookup)
                    let headingItemContainer: FrameNode | undefined;
                    const namingConventions = ['Default Naming', 'Lumos', 'Tailwind', 'Bootstrap', 'Relume'];
                    
                    for (const convention of namingConventions) {
                        const displayName = getDisplayNameWithConvention(name as string, convention);
                        headingItemContainer = headingItemMap.get(displayName);
                        if (headingItemContainer) {
                            console.log(`[SpecimenCompact] 🔍 Found "${name}" using ${convention} convention: "${displayName}"`);
                            break;
                        }
                    }
                    
                    if (!headingItemContainer) {
                        console.warn(`[SpecimenCompact] ⚠️ Could not find node for "${name}" with any naming convention. Available keys:`, Array.from(headingItemMap.keys()));
                    }
                    if (styleToUse && headingItemContainer) {
                        updatePromises.push((async () => {
                            // 🏷️ RENAME NODES: Only rename if naming convention has changed
                            const currentConvention = params.namingConvention || 'Default Naming';
                            const lastConvention = headingItemContainer.getPluginData('lastNamingConvention') || 'Default Naming';
                            
                            if (currentConvention !== lastConvention) {
                                console.log(`[SpecimenCompact] 🔄 Naming convention changed (${lastConvention} → ${currentConvention}), renaming "${headingItemContainer.name}"`);
                                await renameNodesForConvention(headingItemContainer, name as string, currentConvention);
                                headingItemContainer.setPluginData('lastNamingConvention', currentConvention);
                            }
                            
                            // Apply layout grid to heading item
                            applyLayoutGridToItem(headingItemContainer, showGrid, roundingGridSize);
                            
                            const exampleTextNode = headingItemContainer.children.find(n => n.type === 'TEXT') as TextNode | undefined;
                            const labelSpecsRow = headingItemContainer.children.find(n => n.name.startsWith('LabelSpecs')) as FrameNode | undefined;
                            
                            // Handle visibility for entire item container
                            if (styleVisibility && styleVisibility[name as string] !== undefined) {
                                const isVisible = styleVisibility[name as string];
                                
                                if (isVisible) {
                                    // Show: immediate restore entire item
                                    headingItemContainer.opacity = 1;
                                    headingItemContainer.visible = true;
                                } else {
                                    // Hide: immediate collapse entire item
                                    headingItemContainer.opacity = 0;
                                    headingItemContainer.visible = false; // Collapses height in auto layout
                                }
                            } else {
                                headingItemContainer.opacity = 1;
                                headingItemContainer.visible = true;
                            }
                            
                            if (exampleTextNode) {
                                const itemFamily = styleToUse.fontFamily || baseFontFamily;
                                const itemStyle = styleToUse.fontStyle || selectedStyle;
                                const finalItemFont = getValidFont(itemFamily, itemStyle, availableFontsList);
                                await applyTextStyleToNode(exampleTextNode, styleToUse, finalItemFont, availableFontsList);
                                exampleTextNode.fills = [{ type: 'SOLID', color: textColor }];
                                if (exampleTextNode.textAlignHorizontal !== 'LEFT') exampleTextNode.textAlignHorizontal = 'LEFT';
                            }
                            if (labelSpecsRow) {
                                labelSpecsRow.opacity = showSpecLabels ? 1 : 0;
                                if (showSpecLabels) await updateSpecsInRow(labelSpecsRow, styleToUse, params.namingConvention, lineHeightUnit, name as string);
                            }
                        })());
                    }
                });
            } else { console.warn('[SpecimenCompactLayout.update] Could not find Left Column (Headings)');}


            // Update Text Examples in Right Column
            if (rightColumnFrame) {
                const textItemNodes = rightColumnFrame.children.filter(n => n.type === 'FRAME' && n.name.startsWith(FIGMA_NODE_NAMES.ITEM_PREFIX)) as FrameNode[];
                const textItemMap = new Map(textItemNodes?.map(node => [node.name.replace('Item - ', ''), node]));
                const textExampleGroups: { text: keyof TypographySystem }[] = [
                     { text: STYLE_KEYS.MICRO }, { text: STYLE_KEYS.TEXT_SMALL }, { text: STYLE_KEYS.TEXT_MAIN }, { text: STYLE_KEYS.TEXT_LARGE },
                ];

                textExampleGroups.forEach(group => {
                    // Try to find node with multiple naming conventions (robust lookup)
                    let textItemContainer: FrameNode | undefined;
                    const namingConventions = ['Default Naming', 'Lumos', 'Tailwind', 'Bootstrap', 'Relume'];
                    
                    for (const convention of namingConventions) {
                        const displayName = getDisplayNameWithConvention(group.text as string, convention);
                        textItemContainer = textItemMap.get(displayName);
                        if (textItemContainer) {
                            console.log(`[SpecimenCompact] 🔍 Found "${group.text}" using ${convention} convention: "${displayName}"`);
                            break;
                        }
                    }
                    
                    if (!textItemContainer) {
                        console.warn(`[SpecimenCompact] ⚠️ Could not find text node for "${group.text}" with any naming convention. Available keys:`, Array.from(textItemMap.keys()));
                    }
                    if (textItemContainer) {
                        updatePromises.push((async () => {
                            // 🏷️ RENAME NODES: Only rename if naming convention has changed
                            const currentConvention = params.namingConvention || 'Default Naming';
                            const lastConvention = textItemContainer.getPluginData('lastNamingConvention') || 'Default Naming';
                            
                            if (currentConvention !== lastConvention) {
                                console.log(`[SpecimenCompact] 🔄 Naming convention changed (${lastConvention} → ${currentConvention}), renaming text item "${textItemContainer.name}"`);
                                await renameNodesForConvention(textItemContainer, group.text as string, currentConvention);
                                textItemContainer.setPluginData('lastNamingConvention', currentConvention);
                            }
                            
                            // Apply layout grid to text item
                            applyLayoutGridToItem(textItemContainer, showGrid, roundingGridSize);
                            
                            const textStyle = typeSystem[group.text];
                            
                            if (textItemContainer && textStyle) {
                                const textNode = textItemContainer.children.find(n => n.type === 'TEXT') as TextNode | undefined;
                                const labelSpecsRow = textItemContainer.children.find(n => n.name.startsWith('LabelSpecs')) as FrameNode | undefined;

                                // Handle visibility for entire text item container
                                if (styleVisibility && styleVisibility[group.text as string] !== undefined) {
                                    const isVisible = styleVisibility[group.text as string];
                                    
                                    if (isVisible) {
                                        // Show: immediate restore entire item
                                        textItemContainer.opacity = 1;
                                        textItemContainer.visible = true;
                                    } else {
                                        // Hide: immediate collapse entire item
                                        textItemContainer.opacity = 0;
                                        textItemContainer.visible = false; // Collapses height in auto layout
                                    }
                                } else {
                                    textItemContainer.opacity = 1;
                                    textItemContainer.visible = true;
                                }

                                if (textNode) {
                                    const itemFamily = textStyle.fontFamily || baseFontFamily;
                                    const itemStyle = textStyle.fontStyle || selectedStyle;
                                    const finalItemFont = getValidFont(itemFamily, itemStyle, availableFontsList);
                                    await applyTextStyleToNode(textNode, textStyle, finalItemFont, availableFontsList);
                                    textNode.fills = [{ type: 'SOLID', color: textColor }];
                                    if (textNode.textAlignHorizontal !== 'LEFT') textNode.textAlignHorizontal = 'LEFT';
                                    textNode.textAutoResize = 'WIDTH_AND_HEIGHT';
                                    textNode.layoutAlign = 'INHERIT'; // Should be INHERIT if its parent (textItemContainer) is controlling width

                                    let dynamicMultiplier = UPDATER_BASE_CHARACTER_MULTIPLIER;
                                    const textMainStyle = typeSystem[STYLE_KEYS.TEXT_MAIN];
                                    if (textMainStyle && textMainStyle.size && textMainStyle.size > 0 && textStyle.size > 0) {
                                        const sizeRatio = textStyle.size / textMainStyle.size;
                                        dynamicMultiplier = UPDATER_BASE_CHARACTER_MULTIPLIER * Math.pow(sizeRatio, -UPDATER_LINE_LENGTH_ADJUSTMENT_FACTOR);
                                        dynamicMultiplier = Math.max(UPDATER_BASE_CHARACTER_MULTIPLIER * 0.7, Math.min(dynamicMultiplier, UPDATER_BASE_CHARACTER_MULTIPLIER * 1.3));
                                    }
                                    let targetMaxWidth = Math.round(textStyle.size * dynamicMultiplier);
                                    targetMaxWidth = Math.max(200, Math.min(targetMaxWidth, 800));
                                    
                                    try {
                                        if (textNode.maxWidth !== targetMaxWidth) {
                                            textNode.maxWidth = targetMaxWidth;
                                        }
                                    } catch (e) {
                                        console.warn(`[SpecimenCompactLayout.update] Failed to set/update maxWidth on ${textNode.name}: ${e}`);
                                    }
                                }
                                if (labelSpecsRow) {
                                    labelSpecsRow.opacity = showSpecLabels ? 1 : 0;
                                    if (showSpecLabels) await updateSpecsInRow(labelSpecsRow, textStyle, params.namingConvention, lineHeightUnit, group.text as string);
                                }
                            }
                        })());
                    }
                });
            } else { console.warn('[SpecimenCompactLayout.update] Could not find Right Column (Text)');}

            // --- Update Bottom Content Row ---
            const bottomRowFrame = frame.children.find(n => n.name === "Bottom Content Row") as FrameNode | undefined;
            const bottomLeftColumnFrame = bottomRowFrame?.children.find(n => n.name === "Left Column (Headings)") as FrameNode | undefined;
            const bottomRightColumnFrame = bottomRowFrame?.children.find(n => n.name === "Right Column (Text)") as FrameNode | undefined;

            // Update Bottom Left Column (Heading items with secondary font)
            if (bottomLeftColumnFrame) {
                const bottomHeadingItems = bottomLeftColumnFrame.children.filter(n => n.type === 'FRAME' && n.name.startsWith(FIGMA_NODE_NAMES.ITEM_PREFIX)) as FrameNode[];
                
                bottomHeadingItems.forEach(itemContainer => {
                updatePromises.push((async () => {
                        // Apply layout grid to bottom heading item
                        applyLayoutGridToItem(itemContainer, showGrid, roundingGridSize);
                        
                        const textNode = itemContainer.children.find(n => n.type === 'TEXT') as TextNode | undefined;
                        if (textNode) {
                            // Use largest visible style overall for decorative sample (both headings and text)
                            const largestVisibleStyle = getLargestVisibleStyle(typeSystem, styleVisibility);
                            if (largestVisibleStyle.style) {
                                // Use secondary font for headings when available
                                const family = secondaryFontFamily || largestVisibleStyle.style.fontFamily || baseFontFamily;
                                const styleNameForFont = secondaryFontStyle || largestVisibleStyle.style.fontStyle || selectedStyle;
                                const fontForStyle = getValidFont(family, styleNameForFont, availableFontsList);
                                
                                if (textNode.name === "Decorative Aa Headings") {
                                    // 🎯 FIX: Decorative elements should ONLY use largest SIZE, ignore grid font/case overrides
                                    // Create clean style with only size, using main section font settings
                                    const decorativeStyle = {
                                        size: largestVisibleStyle.style.size, // Only use the size from largest visible
                                        fontFamily: fontForStyle.family, // Use main section secondary font
                                        fontStyle: fontForStyle.style,   // Use main section secondary weight
                                        lineHeight: largestVisibleStyle.style.lineHeight, // Keep line height
                                        letterSpacing: largestVisibleStyle.style.letterSpacing, // Keep letter spacing
                                        // Explicitly exclude textCase to keep "Aa" as "Aa"
                                    };
                                    await applyTextStyleToNode(textNode, decorativeStyle, fontForStyle, availableFontsList);
                                    textNode.fills = [{ type: 'SOLID', color: textColor }];
                                    // Ensure content stays as "Aa" regardless of text case settings
                                    if (textNode.characters !== "Aa") {
                                        textNode.characters = "Aa";
                                    }
                                    
                                    // Update Style Label and Weight Spec for bottom heading row
                                    const labelSpecsRow = itemContainer.children.find(n => n.name.startsWith('LabelSpecs')) as FrameNode | undefined;
                                    if (labelSpecsRow) {
                                        const styleLabel = labelSpecsRow.children.find(n => n.name === 'Style Label') as TextNode | undefined;
                                        if (styleLabel) {
                                            styleLabel.characters = fontForStyle.family;
                                        }
                                        
                                        // Update Weight Spec with current secondary font weight
                                        const weightSpec = labelSpecsRow.children.find(n => n.name.includes('Weight Spec')) as TextNode | undefined;
                                        if (weightSpec) {
                                            weightSpec.characters = fontForStyle.style;
                                            // Ensure Weight Spec maintains auto-sizing behavior
                                            weightSpec.textAutoResize = 'WIDTH_AND_HEIGHT';
                                            weightSpec.layoutAlign = 'INHERIT';
                                        }
                                    }
                                } else if (textNode.name === "Heading Character Set") {
                                    // 🎯 FIX: Character sets should use main section fonts, not grid overrides
                                    // Apply h6 style with main section secondary font settings
                                    const h6Style = typeSystem[STYLE_KEYS.H6];
                                    if (h6Style) {
                                        // Create clean style with h6 size but main section secondary font
                                        const characterSetStyle = {
                                            size: h6Style.size,
                                            fontFamily: fontForStyle.family, // Use main section secondary font
                                            fontStyle: fontForStyle.style,   // Use main section secondary weight
                                            lineHeight: h6Style.lineHeight,
                                            letterSpacing: h6Style.letterSpacing,
                                            // No textCase for character sets
                                        };
                                        await applyTextStyleToNode(textNode, characterSetStyle, fontForStyle, availableFontsList);
                                        textNode.fills = [{ type: 'SOLID', color: textColor }];
                                    }
                                }
                            }
                        }
                    })());
                });
            } else { console.warn('[SpecimenCompactLayout.update] Could not find Bottom Left Column (Headings)');}

            // Update Bottom Right Column (Text items with primary font)
            if (bottomRightColumnFrame) {
                const bottomTextItems = bottomRightColumnFrame.children.filter(n => n.type === 'FRAME' && n.name.startsWith(FIGMA_NODE_NAMES.ITEM_PREFIX)) as FrameNode[];
                
                bottomTextItems.forEach(itemContainer => {
                    updatePromises.push((async () => {
                        // Apply layout grid to bottom text item
                        applyLayoutGridToItem(itemContainer, showGrid, roundingGridSize);
                        
                        const textNode = itemContainer.children.find(n => n.type === 'TEXT') as TextNode | undefined;
                        if (textNode) {
                            // Use primary font for text items
                            const primaryFontForText = getValidFont(baseFontFamily, selectedStyle, availableFontsList);
                            
                            if (textNode.name === "Decorative Aa Text") {
                                // Use largest visible style overall for decorative sample (same as headings)
                                const largestVisibleStyle = getLargestVisibleStyle(typeSystem, styleVisibility);
                                if (largestVisibleStyle.style) {
                                    // 🎯 FIX: Decorative elements should ONLY use largest SIZE, ignore grid font/case overrides
                                    // Create clean style with only size, using main section font settings
                                    const decorativeStyle = {
                                        size: largestVisibleStyle.style.size, // Only use the size from largest visible
                                        fontFamily: primaryFontForText.family, // Use main section primary font
                                        fontStyle: primaryFontForText.style,   // Use main section primary weight
                                        lineHeight: largestVisibleStyle.style.lineHeight, // Keep line height
                                        letterSpacing: largestVisibleStyle.style.letterSpacing, // Keep letter spacing
                                        // Explicitly exclude textCase to keep "Aa" as "Aa"
                                    };
                                    await applyTextStyleToNode(textNode, decorativeStyle, primaryFontForText, availableFontsList);
                                    textNode.fills = [{ type: 'SOLID', color: textColor }];
                                    // Ensure content stays as "Aa" regardless of text case settings
                                    if (textNode.characters !== "Aa") {
                                        textNode.characters = "Aa";
                                    }
                                    
                                    // Update Style Label and Weight Spec for bottom text row
                                    const labelSpecsRow = itemContainer.children.find(n => n.name.startsWith('LabelSpecs')) as FrameNode | undefined;
                                    if (labelSpecsRow) {
                                        const styleLabel = labelSpecsRow.children.find(n => n.name === 'Style Label') as TextNode | undefined;
                                        if (styleLabel) {
                                            styleLabel.characters = primaryFontForText.family;
                                        }
                                        
                                        // Update Weight Spec with current primary font weight
                                        const weightSpec = labelSpecsRow.children.find(n => n.name.includes('Weight Spec')) as TextNode | undefined;
                                        if (weightSpec) {
                                            weightSpec.characters = primaryFontForText.style;
                                            // Ensure Weight Spec maintains auto-sizing behavior
                                            weightSpec.textAutoResize = 'WIDTH_AND_HEIGHT';
                                            weightSpec.layoutAlign = 'INHERIT';
                                        }
                                    }
                                }
                            } else if (textNode.name === "Text Character Set") {
                                // 🎯 FIX: Character sets should use main section fonts, not grid overrides
                                // Apply textMain style with main section primary font settings
                                const textMainStyle = typeSystem[STYLE_KEYS.TEXT_MAIN];
                                if (textMainStyle) {
                                    // Create clean style with textMain size but main section primary font
                                    const characterSetStyle = {
                                        size: textMainStyle.size,
                                        fontFamily: primaryFontForText.family, // Use main section primary font
                                        fontStyle: primaryFontForText.style,   // Use main section primary weight
                                        lineHeight: textMainStyle.lineHeight,
                                        letterSpacing: textMainStyle.letterSpacing,
                                        // No textCase for character sets
                                    };
                                    await applyTextStyleToNode(textNode, characterSetStyle, primaryFontForText, availableFontsList);
                                    textNode.fills = [{ type: 'SOLID', color: textColor }];
                                }
                            }
                        }
                })());
                });
            } else { console.warn('[SpecimenCompactLayout.update] Could not find Bottom Right Column (Text)');}



            await Promise.all(updatePromises);
            console.log('[SpecimenCompactLayout.update] Update finished.');

        } catch (error) {
            console.error('[SpecimenCompactLayout.update] Error:', error);
            figma.notify("Error updating Specimen Compact Preview. Check console.", { error: true });
        }
    }
}

// Helper function to register this layout (optional, can be done in a central place)
// import { registerPreviewLayout } from '../preview-layout-registry';
// registerPreviewLayout(new SpecimenCompactLayout()); 