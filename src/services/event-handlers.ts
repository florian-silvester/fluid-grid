// src/event-handlers.ts
// Sets up event listeners for messages from the UI thread.

import { on, emit } from '@create-figma-plugin/utilities';
import {
    FontInfo,
    TypographySystem,
    CreateFluidGridCompactPreviewRequest,
    PreviewLayoutType,
    InitialFontsMessage,
    StylesForFamilyMessage,
    UpdatePreviewRequest,
    PreviewLayoutHandlerParams,
    ColorModeChangedMessage,
    SaveApiKeyEvent,
    LoadedSettingsEvent,
    AutoMatchStylesEvent,
    AutoMatchResultsEvent,
    NormalizeFrameStylesEvent,
    ApplySystemStylesToFrameEvent,
    ApplyMatchesCompleteMessage,
    AvailableFontsListUpdateEvent,
    CreatePreviewEvent,
    LoadPresetsFromStorageEvent,
    SavePresetsToStorageEvent,
    PresetsLoadedFromStorageEvent,
    CapturePreviewSvgEvent,
    PreviewSvgCapturedEvent,

} from '../core/types';
import { updateGivenFrame } from '../preview/preview-updater';
import { managePreview } from '../preview/preview-manager';
import { applyTextStyleToNode } from './utils';
import {
    DARK_MODE_BACKGROUND,
    DARK_MODE_TEXT,
    LIGHT_MODE_BACKGROUND,
    LIGHT_MODE_TEXT,
    SPEC_COLOR,
    LAYOUT_BASE_NAMES,
    INTER_REGULAR,
    FIGMA_NODE_NAMES
} from '../core/constants';
import googleFontFamilyNames from '../core/google-fonts.json';
import { getOpenaiApiKey, generateTextWithLLM, localBodySentence, localArticleHeadline, generateArticleContentWithLLM, generateLocalArticleContent, localHeadline } from '../api/openai-utils';

// Define the structure for the state accessors passed from main.ts
interface StateAccessors {
    setLatestPreviewFrame: (frame: FrameNode | null) => void;
    getLatestPreviewFrame: () => FrameNode | null;
    setCurrentColorMode: (mode: 'light' | 'dark') => void;
    getCurrentColorMode: () => 'light' | 'dark';
    setAvailableFontsList: (fonts: FontInfo[]) => void;
    getAvailableFontsList: () => FontInfo[];
    setLatestSelectedStyle: (style: string) => void;
    setLatestShowSpecLabels: (show: boolean) => void;
    setLatestActiveMode: (mode: 'desktop' | 'mobile') => void;
    setLatestActiveScaleRatio: (ratio: number) => void;
    // Add getters for live tweaking state
    getLiveTweakingTargetFrameId: () => string | null;
    getLiveTweakingNodeMappings: () => Array<{ nodeId: string; systemStyleKey: string }> | null;
    // Add setters for live tweaking state (already in main.ts, ensure interface matches if used directly by event-handlers)
    setLiveTweakingTargetFrameId: (id: string | null) => void; 
    setLiveTweakingNodeMappings: (mappings: Array<{ nodeId: string; systemStyleKey: string }> | null) => void;
    // Add accessors for highlight state
    getOriginalSelectionBeforeHighlight: () => ReadonlyArray<SceneNode> | null;
    setOriginalSelectionBeforeHighlight: (selection: ReadonlyArray<SceneNode> | null) => void;
    getCurrentScanSessionNodeCache: () => Map<string, string[]> | null;
    setCurrentScanSessionNodeCache: (cache: Map<string, string[]> | null) => void;
    // --- NEW for preview highlight ---
    getPreviewNodeMapping: () => Map<string, string[]> | null;
    setPreviewNodeMapping: (mapping: Map<string, string[]> | null) => void;
}

// State variable to track which headline to use (EXPANDED for endless variety)
const headlines = [
    "Heading\nhere", 
    "Paradox Fuels\nProgress", 
    "Silence Mirrors\nThought",
    "Digital\nCrafts",
    "Urban\nRhythms",
    "Code\nPoetry",
    "Pixel\nDreams", 
    "Data\nFlows",
    "Neon\nPulse",
    "Sound\nWaves",
    "Light\nBeams",
    "Storm\nClouds",
    "Ocean\nDepths",
    "Future\nEcho",
    "Mind\nScape",
    "Time\nShift",
    "Space\nWarp",
    "Energy\nBurst",
    "Crystal\nClear",
    "Shadow\nPlay"
];
let currentHeadlineIndex = 0; // Start with the default

const decorativeTexts = ["Aa", "123", "XYZ"];
let currentDecorativeIndex = 0;

// <<< ADDED: Waterfall text cycle state (EXPANDED for endless variety) >>>
const waterfallTexts = [
    "abcdefghijklmnopqrstuvwxyz1234567", 
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567",
    "the quick brown fox jumps over lazy dogs",
    "TYPOGRAPHY IS THE ART OF ARRANGING TYPE",
    "spacing rhythm contrast hierarchy balance",
    "0123456789 FONTS STYLES WEIGHTS METRICS",
    "Lorem ipsum dolor sit amet consectetur",
    "Hamburgefonstiv ABCDEFGH abcdefgh 123",
    "How razzing black wizards jump quickly",
    "Pack my box with five dozen liquor jugs"
];
let currentWaterfallTextIndex = 0;
// <<< END ADDED >>>

// Animation state tracking
let currentTypingAnimation: { cancel: () => void } | null = null;

// Flash effect function for camera feedback
async function performFlashEffect(latestFrame: FrameNode): Promise<void> {
    try {
        console.log('[Event Handlers] 📸 Starting camera flash effect');
        
        // Get current frame background to detect theme
        const originalFrameFills = latestFrame.fills;
        let isCurrentlyDark = false;
        
        if (Array.isArray(originalFrameFills) && originalFrameFills.length > 0) {
            const firstFill = originalFrameFills[0];
            if (firstFill.type === 'SOLID' && firstFill.color) {
                const { r, g, b } = firstFill.color;
                const brightness = (r + g + b) / 3;
                isCurrentlyDark = brightness < 0.5;
            }
        }
        
        // Get all text nodes in frame to flash their colors too
        const textNodes = latestFrame.findAll(node => node.type === 'TEXT') as TextNode[];
        const originalTextFills = textNodes.map(node => ({ 
            node, 
            fills: Array.isArray(node.fills) ? node.fills : [] 
        }));
        
        // Flash colors using ACTUAL theme constants (opposite theme)
        const flashBgColor = isCurrentlyDark 
            ? LIGHT_MODE_BACKGROUND // Flash to light mode if currently dark
            : DARK_MODE_BACKGROUND; // Flash to dark mode if currently light
        
        const flashTextColor = isCurrentlyDark 
            ? LIGHT_MODE_TEXT // Light mode text
            : DARK_MODE_TEXT; // Dark mode text
        
        // 🔥 INSTANT FLASH - Quick onset
        latestFrame.fills = [{ type: 'SOLID', color: flashBgColor }];
        textNodes.forEach(node => {
            try {
                node.fills = [{ type: 'SOLID', color: flashTextColor }];
            } catch (e) {
                // Skip if node can't be modified
            }
        });
        
        console.log('[Event Handlers] 📸 Flash applied instantly!');
        
        // Brief hold at full flash
        await new Promise(resolve => setTimeout(resolve, 80));
        
        // 🌊 SMOOTH FADE BACK - Eased transition with multiple steps
        const steps = 5;
        const stepDuration = 25; // 125ms total fade back
        
        for (let i = 1; i <= steps; i++) {
            const progress = i / steps;
            // Ease-out curve: fast start, slow end
            const easedProgress = 1 - Math.pow(1 - progress, 3);
            
            // Interpolate between flash and original colors
            const lerpColor = (flash: any, original: any, t: number) => ({
                r: flash.r + (original.r - flash.r) * t,
                g: flash.g + (original.g - flash.g) * t,
                b: flash.b + (original.b - flash.b) * t
            });
            
            // Apply interpolated background
            if (Array.isArray(originalFrameFills) && originalFrameFills.length > 0 && originalFrameFills[0].type === 'SOLID') {
                const interpolatedBg = lerpColor(flashBgColor, originalFrameFills[0].color, easedProgress);
                latestFrame.fills = [{ type: 'SOLID', color: interpolatedBg }];
            }
            
            // Apply interpolated text colors
            textNodes.forEach((node, nodeIndex) => {
                try {
                    const originalFills = originalTextFills[nodeIndex]?.fills;
                    if (Array.isArray(originalFills) && originalFills.length > 0 && originalFills[0].type === 'SOLID') {
                        const interpolatedText = lerpColor(flashTextColor, originalFills[0].color, easedProgress);
                        node.fills = [{ type: 'SOLID', color: interpolatedText }];
                    }
                } catch (e) {
                    // Skip if node can't be modified
                }
            });
            
            await new Promise(resolve => setTimeout(resolve, stepDuration));
        }
        
        // Final restore to ensure exact original colors
        latestFrame.fills = originalFrameFills;
        originalTextFills.forEach(({ node, fills }) => {
            try {
                node.fills = fills;
            } catch (e) {
                // Skip if node can't be modified
            }
        });
        
        console.log('[Event Handlers] 📸 Camera flash effect completed');
        
    } catch (flashError) {
        console.warn('[Event Handlers] 📸 Flash effect failed:', flashError);
    }
}

async function typeTextAnimation(
    textNodes: TextNode[],
    targetText: string,
    speed: number = 50 // ms per character - adjustable for feel
): Promise<void> {
    console.log(`[Typing Animation] Starting for ${textNodes.length} nodes: "${targetText}"`);
    
    // For article layouts: Don't use global cancellation - each animation is independent
    let cancelled = false;
    
    // Only cancel existing animations for non-article layouts (specimen/waterfall)
    const isArticleAnimation = textNodes.length === 1 && textNodes[0].name.includes('Example Text -');
    
    if (!isArticleAnimation) {
        // Cancel any existing animation for specimen/waterfall layouts
    if (currentTypingAnimation) {
        currentTypingAnimation.cancel();
        await new Promise(resolve => setTimeout(resolve, 50)); // Brief pause to ensure cleanup
    }

    currentTypingAnimation = {
        cancel: () => { 
            cancelled = true;
            console.log('[Typing Animation] Cancelled');
        }
    };
    } else {
        console.log('[Typing Animation] Article mode - independent animation (no global cancellation)');
    }

    // Initialize with placeholder structure to maintain frame height
    const lineCount = (targetText.match(/\n/g) || []).length + 1;
    const placeholderText = Array(lineCount).fill(' ').join('\n');
    
    textNodes.forEach(node => {
        if (node.fontName !== figma.mixed) {
            node.characters = placeholderText;
        }
    });

    // Add small pause before typing starts
    await new Promise(resolve => setTimeout(resolve, 200));

    // Type character by character, maintaining line structure
    for (let i = 0; i <= targetText.length; i++) {
        if (cancelled) {
            console.log('[Typing Animation] Animation was cancelled, exiting');
            return;
        }
        
        const currentText = targetText.substring(0, i);
        // Pad remaining space to maintain line structure
        const remainingText = targetText.substring(i);
        const paddedText = currentText + remainingText.replace(/./g, ' ');
        
        textNodes.forEach(node => {
            if (node.fontName !== figma.mixed) {
                node.characters = paddedText;
            }
        });
        
        // Pause between characters (skip delay on last character)
        if (i < targetText.length) {
            await new Promise(resolve => setTimeout(resolve, speed));
        }
    }

    // Only clear global animation for non-article layouts
    if (!isArticleAnimation) {
    currentTypingAnimation = null;
    }
    console.log('[Typing Animation] Completed');
}

// Find target text nodes for headline updates (adapts to layout type)
function findTargetTextNodes(frame: FrameNode, isWaterfall: boolean, isArticle: boolean = false): TextNode[] {
    if (isArticle) {
        // Article layout: target specific headline styles only (display, h1, h2, h3, h4, h5, h6)
        return frame.findAll(node => {
            try {
                if (node.type !== 'TEXT') return false;
                if (node.name === FIGMA_NODE_NAMES.FONT_DISPLAY_NAME) return false; 
                if (node.name === FIGMA_NODE_NAMES.DECORATIVE_AA_TEXT) return false; 
                if (node.name === FIGMA_NODE_NAMES.CHARACTER_SET_DISPLAY) return false;
                
                // SPECIFIC TARGETING: Only target actual headline nodes by name pattern
                const isDisplayHeadline = node.name.includes('Example Text - display') || node.name.includes('Example Text - H0');
                const isH1Headline = node.name.includes('Example Text - h1') || node.name.includes('Example Text - H1');
                const isH2Headline = node.name.includes('Example Text - h2') || node.name.includes('Example Text - H2');
                const isH3Headline = node.name.includes('Example Text - h3') || node.name.includes('Example Text - H3');
                const isH4Headline = node.name.includes('Example Text - h4') || node.name.includes('Example Text - H4');
                const isH5Headline = node.name.includes('Example Text - h5') || node.name.includes('Example Text - H5');
                const isH6Headline = node.name.includes('Example Text - h6') || node.name.includes('Example Text - H6');
                
                // Only target actual headline styles, NOT text styles like textMain, textLarge, etc.
                return isDisplayHeadline || isH1Headline || isH2Headline || isH3Headline || isH4Headline || isH5Headline || isH6Headline;
            } catch (nodeAccessError) {
                console.warn(`[findTargetTextNodes] Skipping stale node in article layout:`, nodeAccessError);
                return false;
            }
        }) as TextNode[];
    } else {
        // Specimen compact - find headline nodes by name pattern and content characteristics
        return frame.findAll(node => {
            try {
            if (node.type !== 'TEXT') return false;
                if (node.name === FIGMA_NODE_NAMES.FONT_DISPLAY_NAME) return false; // Exclude the main font display
                if (node.name === FIGMA_NODE_NAMES.DECORATIVE_AA_TEXT) return false; // Exclude decorative Aa text
                if (node.name === FIGMA_NODE_NAMES.CHARACTER_SET_DISPLAY) return false; // Exclude character set display
            
            // Look for nodes that either match original headlines OR have headline characteristics
            const text = node.characters;
            const isOriginalHeadline = headlines.includes(text);
            const hasLineBreak = text.includes('\n');
            const isShortText = text.length < 30; // Headlines are typically short
            const isNotSpecLabel = !node.name.toLowerCase().includes('spec') && !node.name.toLowerCase().includes('label');
            
            // Include if it's an original headline OR if it looks like a headline (short, has line break, not a spec)
            return isOriginalHeadline || (hasLineBreak && isShortText && isNotSpecLabel);
            } catch (nodeAccessError) {
                console.warn(`[findTargetTextNodes] Skipping stale node in specimen layout:`, nodeAccessError);
                return false; // Exclude stale nodes
            }
        }) as TextNode[];
    }
}

// Find body text nodes that should be updated with smart content
function findBodyTextNodes(frame: FrameNode, isArticle: boolean = false): TextNode[] {
    return frame.findAll(node => {
        try {
        if (node.type !== 'TEXT') return false;
            if (node.name === FIGMA_NODE_NAMES.FONT_DISPLAY_NAME) return false; // Exclude the main font display
            if (node.name === FIGMA_NODE_NAMES.DECORATIVE_AA_TEXT) return false; // Exclude decorative Aa text
            if (node.name === FIGMA_NODE_NAMES.CHARACTER_SET_DISPLAY) return false; // Exclude character set display
        
        // LAYOUT-AWARE FIX: Only exclude "Example Text - *" nodes in article layouts
        // In specimen layouts, these nodes SHOULD be updated by Generate Text
        if (isArticle && node.name.startsWith('Example Text -')) return false;
        
        const text = node.characters;
        const isBodyText = text.length > 50; // Body text is longer than headlines
        const isNotSpecLabel = !node.name.toLowerCase().includes('spec') && !node.name.toLowerCase().includes('label');
        const isNotHeadline = !text.includes('\n') || text.length > 30;
        
        // EXCLUDE character set displays (Aa, 123, symbols, alphabet displays)
        const isCharacterDisplay = text.match(/^[A-Za-z0-9\s\(\)\+\-\*]{1,50}$/) && text.length < 50;
        const isAlphabetDisplay = text.includes('ABCDEF') || text.includes('abcdef') || text.includes('123456');
        
        // Only include long body text content
        return isNotSpecLabel && isNotHeadline && isBodyText && !isCharacterDisplay && !isAlphabetDisplay;
        } catch (nodeAccessError) {
            console.warn(`[findBodyTextNodes] Skipping stale node:`, nodeAccessError);
            return false; // Exclude stale nodes
        }
    }) as TextNode[];
}

async function loadFontsForNodes(textNodes: TextNode[]): Promise<void> {
    const fontsToLoad = new Set<FontName>();
    textNodes.forEach(node => { 
        if (node.fontName !== figma.mixed) fontsToLoad.add(node.fontName as FontName); 
    });

    await Promise.all(Array.from(fontsToLoad).map(font => 
        figma.loadFontAsync(font).catch(e => 
            console.warn(`Font load failed: ${font.family} ${font.style}`, e)
        )
    ));
}

async function handleLLMTextGeneration(frame: FrameNode, apiKey: string): Promise<void> {
    try {
        const isWaterfall = frame.name.startsWith(LAYOUT_BASE_NAMES.cleanWaterfall);
        const isArticle = frame.name.startsWith(LAYOUT_BASE_NAMES.structuredText);
        const layoutType = isWaterfall ? 'waterfall' : (isArticle ? 'article' : 'specimen');
        
        console.log(`[LLM Text Generation] 🎬 Starting ${layoutType} generation with API key: ${apiKey.substring(0, 7)}...`);
        
        // Generate text with LLM - improved error handling
        let newText: string;
        let articleContent: any = null;
        
        if (isArticle) {
            // ⚠️ ARTICLE LAYOUT ONLY - DO NOT AFFECT SPECIMEN/WATERFALL
            console.log(`[LLM Text Generation] 🎯 Processing ARTICLE layout with LLM generation`);
            articleContent = await generateArticleContentWithLLM(apiKey);
            if (articleContent && articleContent.headline) {
                newText = articleContent.headline;
                console.log(`[LLM Text Generation] ✅ Generated LLM article content with headline: "${newText}"`);
            } else {
                // Fallback to local article generation
                const localContent = generateLocalArticleContent();
                newText = localContent.headline;
                console.log(`[LLM Text Generation] 📝 Fallback to local article content with headline: "${newText}"`);
            }
        } else {
            // ✅ SPECIMEN & WATERFALL LAYOUTS - UNCHANGED FROM ORIGINAL
            console.log(`[LLM Text Generation] 🎯 Processing ${isWaterfall ? 'WATERFALL' : 'SPECIMEN'} layout - original behavior preserved`);
            const llmLayoutType = isWaterfall ? 'waterfall' : 'specimen';
            newText = await generateTextWithLLM(apiKey, llmLayoutType);
        }
        console.log(`[LLM Text Generation] 📝 API call completed. Raw result: "${newText}"`);
        
        // Validate the generated text
        if (!newText || newText.trim().length === 0) {
            throw new Error('LLM returned empty or invalid text');
        }
        
        console.log(`[LLM Text Generation] ✅ Generated valid text: "${newText}"`);
        
        // Find target nodes (headlines and body text)
        const headlineNodes = findTargetTextNodes(frame, isWaterfall, isArticle);
        const bodyNodes = isWaterfall ? [] : findBodyTextNodes(frame, isArticle); // Update body text for specimens and articles
        console.log(`[LLM Text Generation] 🎯 Found ${headlineNodes.length} headline nodes and ${bodyNodes.length} body text nodes`);
        
        // DEBUG: Log the node names and current text
        headlineNodes.forEach((node, i) => {
            console.log(`[LLM Text Generation] Headline Node ${i}: "${node.name}" - Current text: "${node.characters}" - Font: ${JSON.stringify(node.fontName)}`);
        });
        
        if (headlineNodes.length > 0) {
            // Load fonts first
            await loadFontsForNodes([...headlineNodes, ...bodyNodes]);
            
            // Update body text instantly with smart content (before headline animation)
            if (bodyNodes.length > 0) {
                let bodyIndex = 0;
                bodyNodes.forEach(node => {
                    if (node.fontName !== figma.mixed) {
                        let bodyContent: string;
                        
                        // Use LLM article body content if available for articles
                        if (isArticle && articleContent && articleContent.bodyParagraphs && articleContent.bodyParagraphs[bodyIndex]) {
                            bodyContent = articleContent.bodyParagraphs[bodyIndex];
                            console.log(`[LLM Text Generation] Using LLM body content ${bodyIndex}: "${bodyContent.substring(0, 50)}..."`);
                            bodyIndex++;
                        } else {
                            bodyContent = localBodySentence(); // Fallback to local content
                        }
                        
                        node.characters = bodyContent;
                    }
                });
                console.log(`[LLM Text Generation] 📝 Updated ${bodyNodes.length} body text nodes with ${isArticle && articleContent ? 'LLM' : 'local'} content`);
            }
            
            // 🎭 TYPING ANIMATION for headlines
            if (isArticle) {
                // For articles, animate each headline with LLM content if available
                const animationPromises: Promise<void>[] = [];
                let headlineIndex = 0;
                
                for (const node of headlineNodes) {
                    console.log(`[Article Animation] Processing node: "${node.name}" - Font mixed: ${node.fontName === figma.mixed}`);
                    if (node.fontName !== figma.mixed) {
                        let uniqueHeadline: string;
                        
                        // Use LLM content if available, otherwise generate local content
                        if (articleContent) {
                            // Use main headline for first node, subheadings for h4 nodes
                            if (headlineIndex === 0) {
                                uniqueHeadline = articleContent.headline || localArticleHeadline();
                            } else if (node.name.includes('- h4') && articleContent.subheadings && articleContent.subheadings[headlineIndex - 1]) {
                                uniqueHeadline = articleContent.subheadings[headlineIndex - 1];
                            } else {
                                uniqueHeadline = localArticleHeadline();
                            }
                        } else {
                            uniqueHeadline = localArticleHeadline();
                        }
                        
                        console.log(`[Article Animation] Using headline: "${uniqueHeadline}" for node: "${node.name}"`);
                        
                        // Remove line breaks for h4 headlines (keep them for h1/display)
                        if (node.name.includes('- h4')) {
                            uniqueHeadline = uniqueHeadline.replace('\n', ' ');
                            console.log(`[Article Animation] Processed for h4: "${uniqueHeadline}"`);
                        }
                        
                        // Start all animations simultaneously
                        console.log(`[Article Animation] Starting animation for node: "${node.name}" with text: "${uniqueHeadline}"`);
                        animationPromises.push(typeTextAnimation([node], uniqueHeadline, 25));
                        headlineIndex++;
                    } else {
                        console.warn(`[Article Animation] Skipping node "${node.name}" due to mixed font`);
                    }
                }
                // Wait for all animations to complete
                await Promise.all(animationPromises);
            } else {
                // For specimen/waterfall, use same text for all headlines
                await typeTextAnimation(headlineNodes, newText, 40);
            }
            console.log(`[LLM Text Generation] 🎬 Typing animation completed`);
        }
        
        console.log(`[LLM Text Generation] 🎉 Successfully completed ${layoutType} update`);
    } catch (error) {
        console.error(`[LLM Text Generation] 💥 LLM generation failed:`, error);
        console.warn(`[LLM Text Generation] ⚠️ Falling back to traditional cycling...`);
        // Fallback to traditional cycling on error - this ensures endless generation
        await handleTraditionalTextCycling(frame);
    }
}

async function handleTraditionalTextCycling(frame: FrameNode): Promise<void> {
    // This is the existing logic, extracted for reuse
    if (frame.name.startsWith(LAYOUT_BASE_NAMES.cleanWaterfall)) {
        // --- Waterfall Update Logic ---
        const nextWaterfallIndex = (currentWaterfallTextIndex + 1) % waterfallTexts.length;
        const newWaterfallText = waterfallTexts[nextWaterfallIndex];
        console.log(`[event-handlers] Updating WATERFALL. Applying text: "${newWaterfallText}"`);

        const targetNodes = findTargetTextNodes(frame, true, false);
        
        if (targetNodes.length > 0) {
            await loadFontsForNodes(targetNodes);
            targetNodes.forEach(node => { 
                if (node.fontName !== figma.mixed) {
                    node.characters = newWaterfallText;
                }
            });
            
            console.log(`[event-handlers] Updated ${targetNodes.length} Waterfall nodes text to: "${newWaterfallText}"`);
            currentWaterfallTextIndex = nextWaterfallIndex;
        }
    } else if (frame.name.startsWith(LAYOUT_BASE_NAMES.specimenCompact)) {
        // --- Specimen Compact Update Logic ---
        const nextHeadlineIndex = (currentHeadlineIndex + 1) % headlines.length;
        const newHeadingContent = headlines[nextHeadlineIndex];
        console.log(`[event-handlers] Updating SPECIMEN COMPACT. Applying to 'Heading here' instances: "${newHeadingContent.replace('\n', ' ')}"`);

        const headlineNodes = findTargetTextNodes(frame, false, false);
        const bodyNodes = findBodyTextNodes(frame, false); // isArticle = false for specimen compact
        
        if (headlineNodes.length > 0) {
            await loadFontsForNodes([...headlineNodes, ...bodyNodes]);
            
            // Update headlines
            headlineNodes.forEach(node => { 
                if (node.fontName !== figma.mixed) {
                    node.characters = newHeadingContent;
                }
            });
            
            // Update body text simultaneously
            if (bodyNodes.length > 0) {
                bodyNodes.forEach(node => {
                    if (node.fontName !== figma.mixed) {
                        node.characters = localBodySentence(); // Different content for each node
                    }
                });
                console.log(`[event-handlers] Updated ${bodyNodes.length} body text nodes with different content.`);
            }
            
            console.log(`[event-handlers] Updated Specimen Compact "Heading here" nodes.`);
            currentHeadlineIndex = nextHeadlineIndex;
        }
    } else if (frame.name.startsWith(LAYOUT_BASE_NAMES.structuredText)) {
        // --- Article/Structured Text Update Logic ---
        console.log(`[event-handlers] Updating ARTICLE. Generating unique headlines for each section...`);

        const headlineNodes = findTargetTextNodes(frame, false, true);
        const bodyNodes = findBodyTextNodes(frame, true); // isArticle = true for article layout
        
        console.log(`[Traditional Article Update] Found ${headlineNodes.length} headline nodes:`);
        headlineNodes.forEach((node, i) => {
            console.log(`[Traditional Article Update] Node ${i}: "${node.name}" - Current: "${node.characters}"`);
        });
        
        if (headlineNodes.length > 0) {
            await loadFontsForNodes([...headlineNodes, ...bodyNodes]);
            
            // Update headlines with new article-specific generator - EACH gets different content
            headlineNodes.forEach(node => { 
                if (node.fontName !== figma.mixed) {
                    let uniqueHeadline = localArticleHeadline();
                    console.log(`[Traditional Article Update] Generated "${uniqueHeadline}" for node "${node.name}"`);
                    
                    // Remove line breaks for h4 headlines (keep them for h1/display)
                    if (node.name.includes('- h4')) {
                        uniqueHeadline = uniqueHeadline.replace('\n', ' ');
                        console.log(`[Traditional Article Update] Line breaks removed: "${uniqueHeadline}"`);
                    }
                    
                    console.log(`[Traditional Article Update] Setting characters for "${node.name}": "${uniqueHeadline}"`);
                    node.characters = uniqueHeadline; // Generate DIFFERENT headline for each node
                } else {
                    console.warn(`[Traditional Article Update] Skipping "${node.name}" due to mixed font`);
                }
            });
            
            // Update body text simultaneously
            if (bodyNodes.length > 0) {
                bodyNodes.forEach(node => {
                    if (node.fontName !== figma.mixed) {
                        node.characters = localBodySentence(); // Different content for each node
                    }
                });
                console.log(`[event-handlers] Updated ${bodyNodes.length} body text nodes with different content.`);
            }
            
            console.log(`[event-handlers] Updated Article headline nodes.`);
        }
    }
}

// NEW: Smart text cycling with animation (no API key required)
async function handleSmartTextCycling(frame: FrameNode): Promise<void> {
    try {
        const isWaterfall = frame.name.startsWith(LAYOUT_BASE_NAMES.cleanWaterfall);
        const isArticle = frame.name.startsWith(LAYOUT_BASE_NAMES.structuredText);
        const layoutType = isWaterfall ? 'waterfall' : (isArticle ? 'article' : 'specimen');
        
        console.log(`[Smart Text Cycling] 🎬 Starting ${layoutType} generation with smart buckets...`);
        
        // Generate smart text without LLM
        let newText: string;
        
        if (isArticle) {
            // Use local article content generation
            const localContent = generateLocalArticleContent();
            newText = localContent.headline;
            console.log(`[Smart Text Cycling] 📝 Generated local article headline: "${newText}"`);
        } else if (isWaterfall) {
            // Use smart waterfall generation (call the existing function)
            newText = await generateTextWithLLM('', 'waterfall'); // Empty API key since it uses local buckets
            console.log(`[Smart Text Cycling] 📝 Generated smart waterfall: "${newText}"`);
        } else {
            // Use smart specimen headlines from buckets
            newText = localHeadline();
            console.log(`[Smart Text Cycling] 📝 Generated smart headline: "${newText}"`);
        }
        
        // Find target nodes
        const headlineNodes = findTargetTextNodes(frame, isWaterfall, isArticle);
        const bodyNodes = findBodyTextNodes(frame, isArticle);
        
        if (headlineNodes.length > 0) {
            // Load fonts first
            await loadFontsForNodes([...headlineNodes, ...bodyNodes]);
            
            // Update body text with smart content (instant)
            if (bodyNodes.length > 0) {
                bodyNodes.forEach(node => {
                    if (node.fontName !== figma.mixed) {
                        node.characters = localBodySentence(); // Smart Wikipedia-style content
                    }
                });
                console.log(`[Smart Text Cycling] 📝 Updated ${bodyNodes.length} body text nodes with smart content`);
            }
            
            // 🎭 TYPING ANIMATION for headlines (always enabled)
            if (isArticle) {
                // For articles, animate each headline with different content
                const animationPromises: Promise<void>[] = [];
                let headlineIndex = 0;
                
                for (const node of headlineNodes) {
                    console.log(`[Smart Article Animation] Processing node: "${node.name}"`);
                    if (node.fontName !== figma.mixed) {
                        let uniqueHeadline = localArticleHeadline();
                        
                        // Remove line breaks for h4 headlines (keep them for h1/display)
                        if (node.name.includes('- h4')) {
                            uniqueHeadline = uniqueHeadline.replace('\n', ' ');
                        }
                        
                        console.log(`[Smart Article Animation] Starting animation for "${node.name}": "${uniqueHeadline}"`);
                        animationPromises.push(typeTextAnimation([node], uniqueHeadline, 25));
                        headlineIndex++;
                    }
                }
                // Wait for all animations to complete
                await Promise.all(animationPromises);
            } else {
                // For specimen/waterfall, use same text for all headlines with typing animation
                await typeTextAnimation(headlineNodes, newText, 40);
            }
            console.log(`[Smart Text Cycling] 🎬 Typing animation completed`);
        }
        
        console.log(`[Smart Text Cycling] 🎉 Successfully completed ${layoutType} smart update`);
    } catch (error) {
        console.error(`[Smart Text Cycling] 💥 Smart cycling failed:`, error);
        throw error; // Re-throw to trigger fallback
    }
}

export function initializeEventHandlers(state: StateAccessors) {
    console.log("[event-handlers] >>> Initializing event handlers START...");

    // --- Event Handlers ---
    on('UPDATE_PREVIEW', (data: { typeSystem: TypographySystem, selectedStyle: string, showSpecLabels: boolean, styleVisibility?: { [key: string]: boolean }, availableStyles: string[], activeMode: 'desktop' | 'mobile', activeScaleRatio: number, namingConvention?: string, showGrid?: boolean, roundingGridSize?: number, lineHeightUnit?: 'percent' | 'px' }) => {
        // RESTORED: Original behavior - always use latest frame (generator screen principle)
        const targetFrame = state.getLatestPreviewFrame();
        console.log(`[event-handlers UPDATE_PREVIEW] 🎯 Triggered with namingConvention: "${data.namingConvention}", showGrid: ${data.showGrid}, gridSize: ${data.roundingGridSize}`);
            console.log(`[event-handlers UPDATE_PREVIEW] Using LATEST preview frame: "${targetFrame?.name || 'none'}"`);

        // --- Update the latest preview frame (original generator behavior) ---
        if (targetFrame && !targetFrame.removed) {
            try {
            console.log(`[event-handlers UPDATE_PREVIEW] Attempting to update frame. ID: ${targetFrame.id}, Name: "${targetFrame.name}", Removed: ${targetFrame.removed}`);
            } catch (nameError) {
                console.log(`[event-handlers UPDATE_PREVIEW] Attempting to update frame. ID: ${targetFrame.id}, Name: [stale node], Removed: ${targetFrame.removed}`);
            }
            const baseFontFamily = data.typeSystem.textMain?.fontFamily || 'Inter';
            const processedTypeSystem = { ...data.typeSystem };
            Object.keys(processedTypeSystem).forEach(key => {
                processedTypeSystem[key as keyof TypographySystem].fontFamily = processedTypeSystem[key as keyof TypographySystem].fontFamily || baseFontFamily;
            });
            updateGivenFrame(
                targetFrame,
                processedTypeSystem,
                data.selectedStyle,
                data.showSpecLabels,
                data.styleVisibility || {},
                data.availableStyles,
                state.getCurrentColorMode(),
                state.getAvailableFontsList(),
                data.activeMode,
                data.activeScaleRatio,
                data.namingConvention,
                data.showGrid,
                data.roundingGridSize,
                data.lineHeightUnit
            );
            state.setLatestSelectedStyle(data.selectedStyle);
            state.setLatestShowSpecLabels(data.showSpecLabels);
            state.setLatestActiveMode(data.activeMode);
            state.setLatestActiveScaleRatio(data.activeScaleRatio);
        } else if (targetFrame && targetFrame.removed) {
            console.log(`[event-handlers] UPDATE_PREVIEW ignored, specimen frame ${targetFrame.id} has been removed. Clearing reference.`);
            if (targetFrame === state.getLatestPreviewFrame()) {
                state.setLatestPreviewFrame(null); // Clear the stale reference only if it's the latest
            }
        }

        // --- Safely handle the live-tweaking design frame ---
        const liveFrameId = state.getLiveTweakingTargetFrameId();
        const liveNodeMappings = state.getLiveTweakingNodeMappings();

        if (liveFrameId && liveNodeMappings && liveNodeMappings.length > 0) {
            try {
                const userDesignFrame = figma.getNodeById(liveFrameId);

                if (userDesignFrame && !userDesignFrame.removed) {
                console.log(`%c[event-handlers UPDATE_PREVIEW] LIVE UPDATE TRIGGERED for user frame ID: ${liveFrameId}`, 'background: #222; color: #bada55');
                const updatePromises: Promise<void>[] = [];
                for (const mapping of liveNodeMappings) {
                    const textNode = (userDesignFrame as any).findOne?.((n: SceneNode) => n.id === mapping.nodeId && n.type === 'TEXT') as TextNode | null;
                    if (textNode && !textNode.removed) {
                        const stylePropsToApply = data.typeSystem[mapping.systemStyleKey];
                        if (stylePropsToApply) {
                            const targetFamily = stylePropsToApply.fontFamily;
                            const targetStyle = stylePropsToApply.fontStyle;
                            if (targetFamily && targetStyle) {
                                    try {
                                        // SAFE: Wrap node property access in try-catch to handle stale references
                                        let nodeName = '[stale node]';
                                        try {
                                            nodeName = textNode.name;
                                        } catch {
                                            // Node name inaccessible, use fallback
                                        }
                                        console.log(`   Applying live style ${mapping.systemStyleKey} to node ${nodeName} (${textNode.id})`);
                                updatePromises.push(
                                    applyTextStyleToNode(
                                        textNode,
                                        stylePropsToApply,
                                        { family: targetFamily, style: targetStyle },
                                        state.getAvailableFontsList(),
                                                `LiveUpdate-${nodeName}`
                                            )
                                        );
                                    } catch (nodeAccessError) {
                                        console.warn(`[event-handlers] Skipping stale node ${mapping.nodeId} in live update:`, nodeAccessError);
                                        // Remove this stale mapping from future updates
                                        const updatedMappings = liveNodeMappings.filter(m => m.nodeId !== mapping.nodeId);
                                        if (updatedMappings.length !== liveNodeMappings.length) {
                                            state.setLiveTweakingNodeMappings(updatedMappings.length > 0 ? updatedMappings : null);
                                            console.log(`[event-handlers] Cleaned stale node mapping. Remaining: ${updatedMappings.length}`);
                                        }
                                    }
                            }
                        }
                    }
                }
                Promise.all(updatePromises).catch(err => console.error(`[event-handlers UPDATE_PREVIEW] Error during live update of user frame:`, err));
                } else {
                    console.log(`%c[event-handlers UPDATE_PREVIEW] LIVE UPDATE CONTEXT CLEARED because frame ${liveFrameId} was invalid or removed.`, 'background: #222; color: #ff8888');
                    state.setLiveTweakingTargetFrameId(null);
                    state.setLiveTweakingNodeMappings(null);
                }
            } catch (error) {
                console.log(`%c[event-handlers UPDATE_PREVIEW] LIVE UPDATE ERROR: Node ${liveFrameId} not found or deleted. Clearing context.`, 'background: #222; color: #ff8888');
                state.setLiveTweakingTargetFrameId(null);
                state.setLiveTweakingNodeMappings(null);
            }
        }
    });

    // CREATE_STYLES handler moved to main.ts to avoid duplication

    on('UI_READY', async () => {
        console.log("[event-handlers] Received UI_READY event from UI.");
        try {
            const figmaFontList = await figma.listAvailableFontsAsync();
            const fonts: FontInfo[] = figmaFontList.map(font => ({
                family: font.fontName.family,
                style: font.fontName.style
            }));
            state.setAvailableFontsList(fonts); // Update state via setter

            // Emit the full list for other UI parts that need it
            emit('AVAILABLE_FONTS_LIST_UPDATE', { availableFonts: fonts } as AvailableFontsListUpdateEvent);

            const families = Array.from(new Set(fonts.map(font => font.family))).sort();
            let initialFamily = 'Inter';
            if (!families.includes(initialFamily)) {
                initialFamily = families.length > 0 ? families[0] : 'Arial';
            }
            const initialStyles = fonts
                .filter(font => font.family === initialFamily)
                .map(font => font.style)
                .sort();

            console.log(`[event-handlers] Found ${families.length} families. Initial: ${initialFamily}`);
            emit('INITIAL_FONTS', { families, googleFonts: googleFontFamilyNames, initialFamily, initialStyles });
            figma.ui.postMessage({ type: 'CHECK_THEME' });
        } catch (error) {
            console.error('[event-handlers] Error getting font list:', error);
            const defaultFamilies = ['Inter', 'Arial', 'Times New Roman'];
            const defaultStyles = ['Regular', 'Bold', 'Italic'];
            emit('INITIAL_FONTS', { families: defaultFamilies, googleFonts: googleFontFamilyNames, initialFamily: 'Inter', initialStyles: defaultStyles });
        }
    });

    on('GET_STYLES_FOR_FAMILY', (selectedFamily: string) => {
        console.log(`[event-handlers] Received GET_STYLES_FOR_FAMILY for: ${selectedFamily}`);
        const availableFonts = state.getAvailableFontsList(); // Get state via getter
        if (!availableFonts || availableFonts.length === 0) {
            console.warn('[event-handlers] Font list not available yet.');
            emit('STYLES_FOR_FAMILY', { family: selectedFamily, styles: ['Regular'] });
            return;
        }
        const styles = availableFonts
            .filter(font => font.family === selectedFamily)
            .map(font => font.style)
            .sort();
        console.log(`[event-handlers] Styles for ${selectedFamily}:`, styles);
        emit('STYLES_FOR_FAMILY', { family: selectedFamily, styles: styles.length > 0 ? styles : ['Regular'] });
    });

    on('CREATE_PREVIEW', async (data: CreatePreviewEvent) => {
        console.log(`[event-handlers] CREATE_PREVIEW received with action: ${data.action}, naming convention: ${data.namingConvention}`);
        console.log('[event-handlers] 🎯 styleVisibility status:', !!data.styleVisibility);
        try {
            // Get API key ONLY for structured text (article) layouts - DO NOT affect specimen/waterfall
            let apiKey: string | undefined = undefined;
            if (data.layoutType === 'structuredText') {
                const keyFromStorage = await getOpenaiApiKey();
                apiKey = keyFromStorage || undefined;
                console.log(`[event-handlers] CREATE_PREVIEW API key ${apiKey ? `found (${apiKey.substring(0, 7)}...)` : 'not found'} for ARTICLE layout`);
                console.log(`[event-handlers] CREATE_PREVIEW will pass API key to managePreview: ${!!apiKey}`);
            } else {
                console.log(`[event-handlers] CREATE_PREVIEW skipping API key for ${data.layoutType} layout (specimen/waterfall unchanged)`);
            }
            
            const currentFrame = state.getLatestPreviewFrame();
            const result = await managePreview(
                data.layoutType,
                data.typeSystem,
                data.selectedStyle,
                data.showSpecLabels,
                data.activeMode,
                state.getCurrentColorMode(),
                state.getAvailableFontsList(),
                data.activeScaleRatio,
                data.llmOutput,
                data.action,
                currentFrame ? currentFrame.id : null,
                data.namingConvention,
                data.showGrid,
                data.roundingGridSize,
                data.lineHeightUnit,
                data.styleVisibility,
                apiKey // Only pass API key for article layouts
            );
            
            if (result) {
                state.setLatestPreviewFrame(result.frame);
                state.setPreviewNodeMapping(result.nodeMap);
                console.log('[event-handlers] Stored new preview frame and node map.');
            } else {
                state.setLatestPreviewFrame(null);
                state.setPreviewNodeMapping(null);
                console.log('[event-handlers] Preview creation failed. Cleared frame and node map.');
            }

            // Update latest parameters
            state.setLatestSelectedStyle(data.selectedStyle);
            state.setLatestShowSpecLabels(data.showSpecLabels);
            state.setLatestActiveMode(data.activeMode);
            state.setLatestActiveScaleRatio(data.activeScaleRatio);

            if (data.action === 'create') {
              // Clear live tweaking context only when creating a new frame from scratch
              state.setLiveTweakingTargetFrameId(null);
              state.setLiveTweakingNodeMappings(null);
            }
        } finally {
            emit('OPERATION_COMPLETE');
        }
    });

    on('COLOR_MODE_CHANGED', (data: { mode: 'light' | 'dark' }) => {
        console.log(`[event-handlers] COLOR_MODE_CHANGED received: ${data.mode}`);
        state.setCurrentColorMode(data.mode); // Update state via setter
        const latestFrame = state.getLatestPreviewFrame(); // Get state via getter

        if (latestFrame && !latestFrame.removed) {
          const isDarkMode = data.mode === 'dark';
          const backgroundColor = isDarkMode ? DARK_MODE_BACKGROUND : LIGHT_MODE_BACKGROUND;
          const textColor = isDarkMode ? DARK_MODE_TEXT : LIGHT_MODE_TEXT;

          latestFrame.fills = [{ type: 'SOLID', color: backgroundColor }];

          const textNodes = latestFrame.findAllWithCriteria({ types: ['TEXT'] }) as TextNode[];
          textNodes.forEach(textNode => {
            const currentFill = textNode.fills;
            let isSpecLabel = false;
            if (Array.isArray(currentFill) && currentFill.length > 0 && currentFill[0].type === 'SOLID') {
                 const currentColor = currentFill[0].color;
                 const tolerance = 0.01;
                 isSpecLabel = Math.abs(currentColor.r - SPEC_COLOR.r) < tolerance &&
                               Math.abs(currentColor.g - SPEC_COLOR.g) < tolerance &&
                               Math.abs(currentColor.b - SPEC_COLOR.b) < tolerance;
            }
            if (!isSpecLabel) {
                 textNode.fills = [{ type: 'SOLID', color: textColor }];
            } else {
                 console.log(`[event-handlers] Skipping color change for spec label: ${textNode.name}`);
            }
          });
          console.log(`[event-handlers] Applied ${data.mode} theme to latest preview frame.`);
        } else {
          console.log('[event-handlers] COLOR_MODE_CHANGED ignored - no latest frame available.');
        }
    });

    console.log("[event-handlers] Attaching UPDATE_SPECIMEN_HEADING listener...");
    // --- Smart Text Cycling with Animation (No API Key Required) ---
    on('UPDATE_SPECIMEN_HEADING', async () => { 
        const latestFrame = state.getLatestPreviewFrame();
        if (!latestFrame || latestFrame.removed) {
            console.warn('[event-handlers] No valid preview frame found to update text.');
            return;
        }

        // Notify UI that text generation is starting
        emit('TEXT_GENERATION_START');

        try {
            // 🎬 ALWAYS USE SMART CONTENT + TYPING ANIMATION (No API key needed)
            await handleSmartTextCycling(latestFrame);
        } catch (error) {
            console.error('[event-handlers] Error in UPDATE_SPECIMEN_HEADING:', error);
            // Fallback to basic cycling if smart cycling fails
            await handleTraditionalTextCycling(latestFrame);
        } finally {
            emit('TEXT_GENERATION_COMPLETE');
        }
    });

    // --- NEW: Select all text nodes in the preview frame ---
    on('SELECT_PREVIEW_TEXT_NODES', () => {
        const latestFrame = state.getLatestPreviewFrame();
        if (!latestFrame || latestFrame.removed) {
            figma.notify("No preview frame found to select text from.", { error: true });
            return;
        }

        const textNodes = latestFrame.findAll(n => {
            try {
                return n.type === 'TEXT' && 
                 !n.name.toLowerCase().includes('spec') &&
                       !n.name.toLowerCase().includes('label');
            } catch {
                return false; // Skip stale nodes
            }
        }) as TextNode[];

        if (textNodes.length > 0) {
            figma.currentPage.selection = textNodes;
            figma.notify(`Selected ${textNodes.length} text nodes in the preview.`);
        } else {
            figma.notify("No text nodes found to select in the preview frame.");
        }
    });

    // --- NEW: Event handlers for hover highlighting --- 
    on('HIGHLIGHT_DETECTED_STYLE_GROUP', async (data: { aggregationKey: string }) => {
        console.log(`[Event Handlers] Received HIGHLIGHT_DETECTED_STYLE_GROUP for key: ${data.aggregationKey}`);
        const cache = state.getCurrentScanSessionNodeCache();
        if (!cache) {
            console.warn("[Event Handlers] No scan session node cache available for highlighting.");
            return;
        }
        const nodeIds = cache.get(data.aggregationKey);
        if (nodeIds && nodeIds.length > 0) {
            // Store current selection if not already stored by this highlight sequence
            if (state.getOriginalSelectionBeforeHighlight() === null) {
                state.setOriginalSelectionBeforeHighlight(figma.currentPage.selection);
            }
            const nodesToSelect: SceneNode[] = [];
            for (const id of nodeIds) {
                const node = await figma.getNodeByIdAsync(id);
                // Ensure node exists and is a SceneNode (most displayable nodes are)
                if (node && 'id' in node && node.parent && node.parent.type !== 'DOCUMENT') { // Basic check for SceneNode types
                    nodesToSelect.push(node as SceneNode); // Cast if confident, or add more specific type checks
                }
            }
            if (nodesToSelect.length > 0) {
                figma.currentPage.selection = nodesToSelect;
                // Optionally scroll into view - can be aggressive, use with caution or make configurable
                // figma.viewport.scrollAndZoomIntoView(nodesToSelect);
                console.log(`[Event Handlers] Highlighted ${nodesToSelect.length} nodes for ${data.aggregationKey}.`);
            } else {
                console.log(`[Event Handlers] No valid nodes found for IDs: ${nodeIds.join(', ')} for key ${data.aggregationKey}`);
            }
        } else {
            console.log(`[Event Handlers] No node IDs found in cache for aggregationKey: ${data.aggregationKey}`);
        }
    });

    on('CLEAR_STYLE_HIGHLIGHTS', () => {
        console.log("[Event Handlers] Received CLEAR_STYLE_HIGHLIGHTS.");
        const originalSelection = state.getOriginalSelectionBeforeHighlight();
        if (originalSelection) {
            figma.currentPage.selection = originalSelection;
            state.setOriginalSelectionBeforeHighlight(null); // Clear stored selection
            console.log("[Event Handlers] Restored original selection.");
        } else {
            // If nothing was stored, it might mean the user clicked away or no highlight was active.
            // Optionally, we could clear selection: figma.currentPage.selection = [];
            // But for now, just log if nothing to restore.
            console.log("[Event Handlers] No original selection stored to restore.");
        }
    });

    // --- NEW: Preset persistence handlers ---
    on('LOAD_PRESETS_FROM_STORAGE', async () => {
        console.log('[Event Handlers] 📥 LOAD_PRESETS_FROM_STORAGE event received');
        try {
            const PRESETS_STORAGE_KEY = 'stylegeek-saved-presets';
            console.log('[Event Handlers] 📥 Attempting to load from key:', PRESETS_STORAGE_KEY);
            const savedPresetsRaw = await figma.clientStorage.getAsync(PRESETS_STORAGE_KEY);
            console.log('[Event Handlers] 📥 Raw data from storage:', savedPresetsRaw);
            
            if (savedPresetsRaw && typeof savedPresetsRaw === 'string') {
                const savedPresets = JSON.parse(savedPresetsRaw);
                // Convert createdAt strings back to Date objects
                const presetsWithDates = savedPresets.map((preset: any) => ({
                    ...preset,
                    createdAt: new Date(preset.createdAt)
                }));
                console.log('[Event Handlers] ✅ Successfully loaded', presetsWithDates.length, 'presets from storage');
                console.log('[Event Handlers] ✅ Preset names:', presetsWithDates.map((p: any) => p.name));
                emit('PRESETS_LOADED_FROM_STORAGE', { presets: presetsWithDates });
            } else {
                console.log('[Event Handlers] 📭 No presets found in storage, starting with empty array');
                emit('PRESETS_LOADED_FROM_STORAGE', { presets: [] });
            }
        } catch (error) {
            console.error('[Event Handlers] ❌ Error loading presets from storage:', error);
            emit('PRESETS_LOADED_FROM_STORAGE', { presets: [] });
        }
    });

    on('SAVE_PRESETS_TO_STORAGE', async (data: { presets: any[] }) => {
        console.log('[Event Handlers] 💾 SAVE_PRESETS_TO_STORAGE event received');
        console.log('[Event Handlers] 💾 Saving', data.presets.length, 'presets to storage...');
        console.log('[Event Handlers] 💾 Preset names:', data.presets.map((p: any) => p.name));
        try {
            const PRESETS_STORAGE_KEY = 'stylegeek-saved-presets';
            const presetsToSave = JSON.stringify(data.presets);
            console.log('[Event Handlers] 💾 Stringified data length:', presetsToSave.length);
            await figma.clientStorage.setAsync(PRESETS_STORAGE_KEY, presetsToSave);
            console.log('[Event Handlers] ✅ Successfully saved presets to storage with key:', PRESETS_STORAGE_KEY);
            
            // Test immediate readback
            const testRead = await figma.clientStorage.getAsync(PRESETS_STORAGE_KEY);
            console.log('[Event Handlers] 🔍 Immediate readback test:', testRead ? 'SUCCESS' : 'FAILED');
        } catch (error) {
            console.error('[Event Handlers] ❌ Error saving presets to storage:', error);
            figma.notify('Error saving presets', { error: true });
        }
    });

    // --- NEW: Enhanced JPG capture handler with timing and selection clearing ---
    on('CAPTURE_PREVIEW_SVG', async () => {
        console.log('[Event Handlers] 📸 CAPTURE_PREVIEW_SVG event received (using PNG)');
        try {
            const latestFrame = state.getLatestPreviewFrame();
            
            // Enhanced safety check with try-catch for stale references
            if (!latestFrame) {
                console.warn('[Event Handlers] 📸 No preview frame reference found for JPG capture');
                emit('PREVIEW_SVG_CAPTURED', { svgData: null });
                return;
            }

            // Safe check for removed/deleted frames
            try {
                if (latestFrame.removed) {
                    console.warn('[Event Handlers] 📸 Preview frame was removed, clearing stale reference');
                    state.setLatestPreviewFrame(null); // Clear the stale reference
                    emit('PREVIEW_SVG_CAPTURED', { svgData: null });
                    return;
                }
                
                // Test frame access to catch stale node references
                const frameName = latestFrame.name; // This will throw if node doesn't exist
                console.log('[Event Handlers] 📸 Capturing JPG from frame:', frameName);
                
            } catch (nodeAccessError) {
                console.warn('[Event Handlers] 📸 Frame node no longer exists (stale reference), clearing state');
                state.setLatestPreviewFrame(null); // Clear the stale reference
                emit('PREVIEW_SVG_CAPTURED', { svgData: null });
                return;
            }

            // 🎯 CLEAR SELECTION AND CREATE TEMPORARY CLONE TO AVOID BORDER
            const originalSelection = figma.currentPage.selection;
            figma.currentPage.selection = []; // Clear selection
            console.log('[Event Handlers] 📸 Cleared selection');

            // 🎯 WAIT FOR NEXT COMPLETE HEADING CYCLE
            console.log('[Event Handlers] 📸 Waiting for next complete heading cycle...');
            
            // Set up a promise that resolves when text generation completes
            const waitForCompleteHeading = new Promise<void>((resolve) => {
                let timeoutId: number;
                
                const completeListener = on('TEXT_GENERATION_COMPLETE', () => {
                    console.log('[Event Handlers] 📸 Complete heading detected, proceeding with capture');
                    clearTimeout(timeoutId);
                    completeListener(); // Clean up listener
                    resolve();
                });
                
                // Fallback timeout in case no text animation is happening
                timeoutId = setTimeout(() => {
                    console.log('[Event Handlers] 📸 No text animation detected, proceeding with capture');
                    completeListener(); // Clean up listener
                    resolve();
                }, 1000);
            });
            
            // 📸 INSTANT CAMERA FLASH EFFECT - Immediate visual feedback!
            await performFlashEffect(latestFrame);
            
            // Skip text update for capture - not needed 
            // emit('UPDATE_SPECIMEN_HEADING');
            // await waitForCompleteHeading;
            
            // Brief pause to ensure frame is stable after flash
            await new Promise(resolve => setTimeout(resolve, 50));

            // 🎭 CREATE TEMPORARY CLONE FOR CLEAN EXPORT
            let frameToExport = latestFrame;
            let tempClone: FrameNode | null = null;
            
            try {
                // Clone the frame to export without any selection artifacts
                tempClone = latestFrame.clone();
                tempClone.name = `${latestFrame.name} - TEMP EXPORT`;
                tempClone.x = latestFrame.x + latestFrame.width + 100; // Place off to the side
                tempClone.y = latestFrame.y;
                frameToExport = tempClone;
                console.log('[Event Handlers] 📸 Created temporary clone for export');
            } catch (cloneError) {
                console.warn('[Event Handlers] 📸 Clone failed, using original frame:', cloneError);
                frameToExport = latestFrame;
            }

            // 📸 CAPTURE PNG AFTER FLASH EFFECT
            try {
                const pngData = await frameToExport.exportAsync({ 
                    format: 'PNG',
                    useAbsoluteBounds: false,
                });
                
                // Convert to base64 data URL
                const base64String = figma.base64Encode(pngData);
                const pngDataUrl = `data:image/png;base64,${base64String}`;
                console.log('[Event Handlers] 📸 PNG captured successfully after flash, data URL length:', pngDataUrl.length);
                
                emit('PREVIEW_SVG_CAPTURED', { svgData: pngDataUrl });
            } finally {
                // 🧹 CLEANUP TEMPORARY CLONE
                if (tempClone) {
                    try {
                        tempClone.remove();
                        console.log('[Event Handlers] 📸 Removed temporary clone');
                    } catch (cleanupError) {
                        console.warn('[Event Handlers] 📸 Failed to cleanup temp clone:', cleanupError);
                    }
                }
                
                // 🔄 RESTORE ORIGINAL SELECTION
                figma.currentPage.selection = originalSelection;
                console.log('[Event Handlers] 📸 Restored original selection');
            }
            
        } catch (error) {
            console.error('[Event Handlers] ❌ Error capturing PNG:', error);
            // Clear any stale frame reference on error
            state.setLatestPreviewFrame(null);
            emit('PREVIEW_SVG_CAPTURED', { svgData: null });
        }
    });
} 