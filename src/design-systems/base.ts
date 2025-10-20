import { STYLE_KEYS } from '../core/constants';

export interface FigmaTextStyle {
  id: string;
  name: string;
  fontSize: number;
  fontFamily: string;
  fontWeight: string;
  lineHeight: number;
  letterSpacing: number;
}

export interface StyleWithMatching extends FigmaTextStyle {
  isOpen: boolean;
  mappedSystemStyle: string;
  group?: string;
  originalName?: string;
}

export interface DesignSystemHandler {
  name: string;
  
  // Detection
  detectSystem(styles: FigmaTextStyle[]): boolean;
  
  // Import screen logic
  groupStyles(styles: FigmaTextStyle[]): StyleWithMatching[];
  getSystemStyleOptions(): string[];
  
  // Generator/update flow logic  
  createBlueprint(styles: FigmaTextStyle[] | TextStyle[]): Map<string, string>;
  updateStylesFromBlueprint(
    blueprint: Map<string, string>, 
    newTypographySystem: any, 
    newFontFamily: string, 
    newFontStyle: string,
    availableFontStyles: string[]
  ): Promise<void>;
  
  // System-specific smart import (optional)
  smartImport?(availableFontStyles: string[]): Promise<{ success: boolean; message?: string }>;
  
  // Weight mapping logic (for systems like Relume that have weight variations)
  checkWeightMismatches?(
    styles: FigmaTextStyle[] | TextStyle[], 
    newFontFamily: string, 
    availableFontStyles: string[]
  ): { hasMismatches: boolean; missingWeights: string[]; availableWeights: string[] };
}

// Common system style keys (internal)
export const INTERNAL_SYSTEM_KEYS = [
  STYLE_KEYS.DISPLAY, STYLE_KEYS.H1, STYLE_KEYS.H2, STYLE_KEYS.H3, STYLE_KEYS.H4, STYLE_KEYS.H5, STYLE_KEYS.H6,
  STYLE_KEYS.TEXT_LARGE, STYLE_KEYS.TEXT_MAIN, STYLE_KEYS.TEXT_SMALL, STYLE_KEYS.MICRO
] as const;

export type InternalSystemKey = typeof INTERNAL_SYSTEM_KEYS[number];

// Helper function to get display name for internal keys
export function getDisplayNameForKey(key: InternalSystemKey, systemName: string): string {
  switch (systemName) {
    case 'Lumos':
      return getLumosDisplayName(key);
    case 'Relume':
      return getRelumeDisplayName(key);
    default:
      return getDefaultDisplayName(key);
  }
}

function getLumosDisplayName(key: InternalSystemKey): string {
  const mapping: Record<InternalSystemKey, string> = {
    [STYLE_KEYS.DISPLAY]: 'Display',
    [STYLE_KEYS.H1]: 'H1',
    [STYLE_KEYS.H2]: 'H2', 
    [STYLE_KEYS.H3]: 'H3',
    [STYLE_KEYS.H4]: 'H4',
    [STYLE_KEYS.H5]: 'H5',
    [STYLE_KEYS.H6]: 'H6',
    [STYLE_KEYS.TEXT_LARGE]: 'Text Large',
    [STYLE_KEYS.TEXT_MAIN]: 'Text Main',
    [STYLE_KEYS.TEXT_SMALL]: 'Text Small',
    [STYLE_KEYS.MICRO]: 'Micro'
  };
  return mapping[key] || key;
}

function getRelumeDisplayName(key: InternalSystemKey): string {
  const mapping: Record<InternalSystemKey, string> = {
    [STYLE_KEYS.DISPLAY]: 'H0',
    [STYLE_KEYS.H1]: 'H1',
    [STYLE_KEYS.H2]: 'H2',
    [STYLE_KEYS.H3]: 'H3', 
    [STYLE_KEYS.H4]: 'H4',
    [STYLE_KEYS.H5]: 'H5',
    [STYLE_KEYS.H6]: 'H6',
    [STYLE_KEYS.TEXT_LARGE]: 'Text Large',
    [STYLE_KEYS.TEXT_MAIN]: 'Text Main',
    [STYLE_KEYS.TEXT_SMALL]: 'Text Small',
    [STYLE_KEYS.MICRO]: 'Text Tiny'
  };
  return mapping[key] || key;
}

function getDefaultDisplayName(key: InternalSystemKey): string {
  const mapping: Record<InternalSystemKey, string> = {
    [STYLE_KEYS.DISPLAY]: 'H0',
    [STYLE_KEYS.H1]: 'H1',
    [STYLE_KEYS.H2]: 'H2',
    [STYLE_KEYS.H3]: 'H3',
    [STYLE_KEYS.H4]: 'H4', 
    [STYLE_KEYS.H5]: 'H5',
    [STYLE_KEYS.H6]: 'H6',
    [STYLE_KEYS.TEXT_LARGE]: 'Text Large',
    [STYLE_KEYS.TEXT_MAIN]: 'Text Main',
    [STYLE_KEYS.TEXT_SMALL]: 'Text Small',
    [STYLE_KEYS.MICRO]: 'Text Tiny'
  };
  return mapping[key] || key;
} 