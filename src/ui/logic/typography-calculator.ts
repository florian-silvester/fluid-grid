// src/ui/logic/typography-calculator.ts
// This file will contain the logic for calculating the typography system. 

import { TypographySystem, TypographyStyle } from "../../core/types";
import { TypographyModeSettings } from "../state";
import { TYPOGRAPHY_SCALE_POINTS, STYLE_KEYS, TYPOGRAPHY_SCALE_ORDER } from "../../core/constants";

export interface CalculateStylesParams {
  modeSettings: TypographyModeSettings;
  fontFamily: string;
  fontStyle: string;
  lineHeightCurve: 'inverse-smooth' | 'linear';
  letterSpacingCurve: 'inverse-smooth' | 'linear';
  explicitBaseSize?: number;
  availableStyleAnchors?: {
    headlineMin: string; // e.g., 'h6' or 'textSmall' 
    headlineMax: string; // e.g., 'display' or 'h1'
    textMin: string;     // e.g., 'micro' or 'textSmall'
    textMax: string;     // e.g., 'textLarge' or 'textMain'
  };
  // Secondary font for headlines
  secondaryFontFamily?: string;
  secondaryFontStyle?: string;
}

export function calculateStyles({
  modeSettings,
  fontFamily,
  fontStyle,
  lineHeightCurve,
  letterSpacingCurve,
  explicitBaseSize,
  availableStyleAnchors,
  secondaryFontFamily,
  secondaryFontStyle,
}: CalculateStylesParams): TypographySystem {

  const {
    baseSize: rawBaseSizeFromState,
    scaleRatio,
    letterSpacing,
    maxLetterSpacing,
    headlineMinLineHeight,
    headlineMaxLineHeight,
    textMinLineHeight,
    textMaxLineHeight,
  } = modeSettings;

  const rawBaseSize = typeof explicitBaseSize === 'number' && explicitBaseSize > 0 
                      ? explicitBaseSize 
                      : rawBaseSizeFromState;
  
  const baseSize = Math.round(rawBaseSize);

  const minExp = TYPOGRAPHY_SCALE_POINTS.textSmall; // -0.5
  const maxExp = TYPOGRAPHY_SCALE_POINTS.display; // 4.25
  const baseExp = TYPOGRAPHY_SCALE_POINTS.textMain; // 0
  const expRange = maxExp - minExp; // 4.75

  const styles: TypographySystem = {};

  for (const [name, exponent] of Object.entries(TYPOGRAPHY_SCALE_POINTS)) {
    let calculatedSize: number = baseSize * Math.pow(scaleRatio, exponent);

    const preciseSize = calculatedSize;
    const roundedSize = Math.round(calculatedSize);

    const isHeadline = TYPOGRAPHY_SCALE_ORDER.HEADINGS.includes(name as any);
    
    let lh_val_small: number;
    let lh_val_display: number;
    let fs_at_scale_small: number;
    let fs_at_scale_display: number;
    let scale_small_exp: number;
    let scale_display_exp: number;
    
    if (isHeadline) {
      // Use dynamic headline anchors if available, fallback to defaults
      const headlineMinAnchor = availableStyleAnchors?.headlineMin || STYLE_KEYS.H6;
      const headlineMaxAnchor = availableStyleAnchors?.headlineMax || STYLE_KEYS.DISPLAY;
      
      scale_small_exp = TYPOGRAPHY_SCALE_POINTS[headlineMinAnchor] ?? TYPOGRAPHY_SCALE_POINTS[STYLE_KEYS.H6];
      scale_display_exp = TYPOGRAPHY_SCALE_POINTS[headlineMaxAnchor] ?? TYPOGRAPHY_SCALE_POINTS[STYLE_KEYS.DISPLAY];
      fs_at_scale_small = baseSize * Math.pow(scaleRatio, scale_small_exp);
      fs_at_scale_display = baseSize * Math.pow(scaleRatio, scale_display_exp);
      lh_val_small = headlineMaxLineHeight / 100;
      lh_val_display = headlineMinLineHeight / 100;
    } else {
      // Use dynamic text anchors if available, fallback to defaults
      const textMinAnchor = availableStyleAnchors?.textMin || STYLE_KEYS.MICRO;
      const textMaxAnchor = availableStyleAnchors?.textMax || STYLE_KEYS.TEXT_LARGE;
      
      scale_small_exp = TYPOGRAPHY_SCALE_POINTS[textMinAnchor] ?? TYPOGRAPHY_SCALE_POINTS[STYLE_KEYS.MICRO];
      scale_display_exp = TYPOGRAPHY_SCALE_POINTS[textMaxAnchor] ?? TYPOGRAPHY_SCALE_POINTS[STYLE_KEYS.TEXT_LARGE];
      fs_at_scale_small = baseSize * Math.pow(scaleRatio, scale_small_exp);
      fs_at_scale_display = baseSize * Math.pow(scaleRatio, scale_display_exp);
      lh_val_small = textMaxLineHeight / 100;
      lh_val_display = textMinLineHeight / 100;
    }
    
    const current_fs = preciseSize;
    let calculatedLineHeight: number;

    if (Math.abs(fs_at_scale_display - fs_at_scale_small) < 0.001) {
        const expRangeForFallback = scale_display_exp - scale_small_exp;
        const rawExponentFraction = expRangeForFallback === 0 ? 0 : (exponent - scale_small_exp) / expRangeForFallback;
        calculatedLineHeight = lh_val_small + (lh_val_display - lh_val_small) * rawExponentFraction;
    } else {
        if (lineHeightCurve === 'linear') {
            const exponentRange = scale_display_exp - scale_small_exp;
            const fraction = exponentRange === 0 ? 0 : (exponent - scale_small_exp) / exponentRange;
            calculatedLineHeight = lh_val_small + (lh_val_display - lh_val_small) * fraction;
        } else {
            if (Math.abs(1/fs_at_scale_display - 1/fs_at_scale_small) < 0.00001 || fs_at_scale_small < 0.1 || current_fs < 0.1) {
                // Fallback to linear if inverse calculation is unstable (division by zero)
                const expRangeForFallback = scale_display_exp - scale_small_exp;
                const rawExponentFraction = expRangeForFallback === 0 ? 0 : (exponent - scale_small_exp) / expRangeForFallback;
                calculatedLineHeight = lh_val_small + (lh_val_display - lh_val_small) * rawExponentFraction;
            } else {
                const B_lh = (lh_val_display - lh_val_small) / (1/fs_at_scale_display - 1/fs_at_scale_small);
                const A_lh = lh_val_small - B_lh / fs_at_scale_small;
                calculatedLineHeight = A_lh + B_lh / current_fs;
            }
        }
    }

    // Use dynamic letter spacing anchors if available, fallback to defaults
    const letterSpacingMinAnchor = availableStyleAnchors?.textMin || STYLE_KEYS.MICRO;
    const letterSpacingMaxAnchor = availableStyleAnchors?.headlineMax || STYLE_KEYS.DISPLAY;
    
    const ls_small_exp = TYPOGRAPHY_SCALE_POINTS[letterSpacingMinAnchor] ?? TYPOGRAPHY_SCALE_POINTS[STYLE_KEYS.MICRO];
    const ls_display_exp = TYPOGRAPHY_SCALE_POINTS[letterSpacingMaxAnchor] ?? TYPOGRAPHY_SCALE_POINTS[STYLE_KEYS.DISPLAY];
    const ls_at_scale_small = baseSize * Math.pow(scaleRatio, ls_small_exp);
    const ls_at_scale_display = baseSize * Math.pow(scaleRatio, ls_display_exp);
    
    const ls_val_small = letterSpacing;
    const ls_val_display = maxLetterSpacing;
    let calculatedLetterSpacing: number;

    if (Math.abs(ls_at_scale_display - ls_at_scale_small) < 0.001) {
        const ls_expRange = ls_display_exp - ls_small_exp;
        const rawExponentFraction = ls_expRange === 0 ? 0 : (exponent - ls_small_exp) / ls_expRange;
        calculatedLetterSpacing = ls_val_small + (ls_val_display - ls_val_small) * rawExponentFraction;
    } else {
      if (letterSpacingCurve === 'linear') {
        const ls_expRange = ls_display_exp - ls_small_exp;
        const fraction = ls_expRange === 0 ? 0 : (exponent - ls_small_exp) / ls_expRange;
        calculatedLetterSpacing = ls_val_small + (ls_val_display - ls_val_small) * fraction;
      } else { // 'inverse-smooth'
        if (Math.abs(1/ls_at_scale_display - 1/ls_at_scale_small) < 0.00001 || ls_at_scale_small < 0.1 || preciseSize < 0.1) {
          // Fallback to linear if inverse calculation is unstable
          const ls_expRange = ls_display_exp - ls_small_exp;
          const rawExponentFraction = ls_expRange === 0 ? 0 : (exponent - ls_small_exp) / ls_expRange;
          calculatedLetterSpacing = ls_val_small + (ls_val_display - ls_val_small) * rawExponentFraction;
        } else {
          const B_ls = (ls_val_display - ls_val_small) / (1/ls_at_scale_display - 1/ls_at_scale_small);
          const A_ls = ls_val_small - B_ls / ls_at_scale_small;
          calculatedLetterSpacing = A_ls + B_ls / preciseSize;
        }
      }
    }
    
    // Determine which font to use based on style type
    const isHeadlineStyle = TYPOGRAPHY_SCALE_ORDER.HEADINGS.includes(name as any);
    const styleFontFamily = isHeadlineStyle && secondaryFontFamily ? secondaryFontFamily : fontFamily;
    const styleFontStyle = isHeadlineStyle && secondaryFontStyle ? secondaryFontStyle : fontStyle;
    
    console.log(`[typography-calculator] 🎨 Style "${name}": isHeadline=${isHeadlineStyle}, font="${styleFontFamily}", secondaryAvailable="${secondaryFontFamily}"`);;

    styles[name] = {
      size: roundedSize,
      lineHeight: calculatedLineHeight,
      letterSpacing: calculatedLetterSpacing,
      fontFamily: styleFontFamily,
      fontStyle: styleFontStyle,
      textCase: "Original",
      customName: undefined,
    };
  }

  if (styles[STYLE_KEYS.H5]) styles[STYLE_KEYS.TEXT_LARGE].size = styles[STYLE_KEYS.H5].size;

  if (styles[STYLE_KEYS.H6]) {
    styles[STYLE_KEYS.TEXT_MAIN].size = styles[STYLE_KEYS.H6].size;
  }
  if (styles[STYLE_KEYS.H5]) {
    styles[STYLE_KEYS.TEXT_LARGE].letterSpacing = styles[STYLE_KEYS.H5].letterSpacing;
  }

  return styles;
} 