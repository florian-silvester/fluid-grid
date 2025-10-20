// src/constants.ts - Constant values for Fluid Grid
import { PreviewLayoutType, ScalePoint } from './types';

// --- Preview Frame Naming & Layout ---
export const PREVIEW_FRAME_NAME = 'Fluid Grid Spacing';
export const PREVIEW_FRAME_NAME_COMPACT = 'Fluid Grid Compact';
export const PREVIEW_FRAME_NAME_WATERFALL = 'Grid Waterfall';
export const PREVIEW_FRAME_NAME_TYPE_TOOL = "Fluid Grid Preview"; // Added for preview

// Base names for different preview frame types
export const LAYOUT_BASE_NAMES: { [key in PreviewLayoutType]: string } = {
    specimenCompact: 'FluidGrid',
    cleanWaterfall: 'Waterfall',
    structuredText: 'Article'
};

// --- Dimensions & Spacing ---
export const PREVIEW_WIDTH = 1440;
export const FRAME_CORNER_RADIUS = 24;
export const FRAME_PADDING_HORIZONTAL = 64;
export const FRAME_PADDING_VERTICAL = 64;
export const MIDDLE_COLUMN_WIDTH = 656;
export const ITEM_SPACING = 24;
export const ITEM_INTERNAL_SPACING = 32;
export const SECTION_SPACING = 80;
export const HORIZONTAL_TEXT_SECTION_SPACING = 64;
export const RIGHT_COLUMN_TEXT_WIDTH = 440; // Consider removing if not used
export const SPEC_FONT_SIZE = 10;

// --- Colors ---
// Note: These are Figma API RGB values (0-1 range)
export const SPEC_COLOR: RGB = { r: 0.5, g: 0.5, b: 0.5 };
export const TEXT_COLOR_LIGHT: RGB = { r: 0x21 / 255, g: 0x21 / 255, b: 0x21 / 255 }; // #212121
export const LIGHT_MODE_BACKGROUND: RGB = { r: 1, g: 1, b: 1 }; // #FFFFFF
export const LIGHT_MODE_TEXT: RGB = TEXT_COLOR_LIGHT;

export const LIGHT_MODE_BORDER_DEFAULT: RGB = { r: 0xE6 / 255, g: 0xE6 / 255, b: 0xE6 / 255 }; // #E6E6E6

export const DARK_MODE_BACKGROUND: RGB = { r: 0x10 / 255, g: 0x10 / 255, b: 0x10 / 255 }; // #101010
export const DARK_MODE_TEXT: RGB = { r: 0xEE / 255, g: 0xEE / 255, b: 0xEE / 255 }; // #EEEEEE

export const DARK_MODE_BORDER_DEFAULT: RGB = { r: 0x44 / 255, g: 0x44 / 255, b: 0x44 / 255 }; // #444444

// export const LABEL_SPECS_BORDER_COLOR: RGBA = { r: 230 / 255, g: 230 / 255, b: 230 / 255, a: 0.2 }; // Old RGBA constant
export const LABEL_SPECS_BORDER_RGB: RGB = { r: 138 / 255, g: 138 / 255, b: 138 / 255 }; // Updated to #8A8A8A
export const LABEL_SPECS_BORDER_OPACITY: number = 0.2; // New opacity constant

// --- Default Fonts ---
// Note: These require figma.loadFontAsync before use
export const INTER_REGULAR: FontName = { family: "Inter", style: "Regular" };
export const INTER_BOLD: FontName = { family: "Inter", style: "Bold" };

// --- Style Grouping & Naming ---
// MIDDLE_COLUMN_STYLE_NAMES and HORIZONTAL_TEXT_STYLE_NAMES removed as they were specific to the 'specimen' layout
// export const MIDDLE_COLUMN_STYLE_NAMES = new Set([
//     'display', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'
// ]);

// export const HORIZONTAL_TEXT_STYLE_NAMES = ['textLarge', 'textMain', 'textSmall', 'micro'];

// --- Character Sets ---
export const NUMBERS_SET = "1234567890";
export const UPPERCASE_SET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const LOWERCASE_SET = "abcdefghijklmnopqrstuvwxyz";
export const SPECIAL_SET = "(+,.*?-{ })"; 

// --- Typographic Ratios ---
export const PRESET_RATIOS_MAP: { [key: string]: number } = {
  "Minor Second": 1.067,
  "Major Second": 1.125,
  "Minor Third": 1.200,
  "Major Third": 1.250,
  "Perfect Fourth": 1.333,
  "Augmented Fourth": 1.414,
  "Perfect Fifth": 1.500,
  "Golden Ratio": 1.618,
};

// <<< ADDED scalePoints definition >>>
export const TYPOGRAPHY_SCALE_POINTS: ScalePoint = {
  display: 6,
  h1: 5,
  h2: 4,
  h3: 3,
  h4: 2,
  h5: 1,
  h6: 0,
  textMain: 0,
  textLarge: 1,
  textSmall: -1,
  micro: -2,
}; 

// --- Typography Style Keys (Individual Constants) ---
export const STYLE_KEYS = {
  DISPLAY: 'display',
  H1: 'h1', 
  H2: 'h2',
  H3: 'h3',
  H4: 'h4',
  H5: 'h5',
  H6: 'h6',
  TEXT_LARGE: 'textLarge',
  TEXT_MAIN: 'textMain', 
  TEXT_SMALL: 'textSmall',
  MICRO: 'micro'
} as const;

// --- Typography Scale Order ---
export const TYPOGRAPHY_SCALE_ORDER = {
  ALL_STYLES: [
    STYLE_KEYS.DISPLAY, 
    STYLE_KEYS.H1, 
    STYLE_KEYS.H2, 
    STYLE_KEYS.H3, 
    STYLE_KEYS.H4, 
    STYLE_KEYS.H5, 
    STYLE_KEYS.H6, 
    STYLE_KEYS.TEXT_LARGE, 
    STYLE_KEYS.TEXT_MAIN, 
    STYLE_KEYS.TEXT_SMALL, 
    STYLE_KEYS.MICRO
  ] as const,
  HEADINGS: [
    STYLE_KEYS.DISPLAY, 
    STYLE_KEYS.H1, 
    STYLE_KEYS.H2, 
    STYLE_KEYS.H3, 
    STYLE_KEYS.H4, 
    STYLE_KEYS.H5, 
    STYLE_KEYS.H6
  ] as const,
  TEXT_STYLES: [
    STYLE_KEYS.TEXT_LARGE, 
    STYLE_KEYS.TEXT_MAIN, 
    STYLE_KEYS.TEXT_SMALL, 
    STYLE_KEYS.MICRO
  ] as const
} as const;

// --- Figma Node Naming Patterns ---
export const FIGMA_NODE_NAMES = {
  // Simple naming functions (take display name directly)
  EXAMPLE_TEXT: (displayName: string) => `Example Text - ${displayName}`,
  ITEM_CONTAINER: (displayName: string) => `Item - ${displayName}`,
  LABEL_SPECS_ROW: (displayName: string) => `LabelSpecs - ${displayName}`,
  
  // Fixed names (no convention dependency)
  FONT_DISPLAY_NAME: "Font Display Name",
  DECORATIVE_AA_TEXT: "Decorative Aa Text", 
  CHARACTER_SET_DISPLAY: "Character Set Display",
  
  // Search patterns (for finding nodes)
  EXAMPLE_TEXT_PREFIX: "Example Text -",
  ITEM_PREFIX: "Item -", 
  LABELSPECS_PREFIX: "LabelSpecs",
  SPEC_SUFFIX: " Spec -"
} as const; 