import { h, Fragment, RefObject } from "preact";
import { TargetedEvent } from 'preact/compat';
import { useRef, useState, useEffect } from "preact/hooks";

import { FontControlSection } from '../components/FontControlSection'; 
import { SpacingDistributionMaxSection } from '../components/SpacingDistributionMaxSection';
import { SpacingDistributionMinSection } from '../components/SpacingDistributionMinSection';
import { MarginSection } from '../components/MarginSection';
import { GutterSection } from '../components/GutterSection';
import { SpacingGridSection } from '../components/SpacingGridSection';
import { FooterSection } from '../components/FooterSection';
import { HeaderTabsSection } from '../components/HeaderTabsSection';
import { Icon } from '../components/Icon';
import { CustomSingleSlider } from "../components/CustomSingleSlider";
import { RangeSlider } from "../components/RangeSlider";

import { TypographySystem, TypographyStyle } from '../../core/types';
import { TypographyModeSettings } from '../state';
import { useTypographyState } from "../hooks/useTypographyState";
import { calculateStyles } from "../logic/typography-calculator";

// We will define the full props interface in the next step.
// For now, we'll use `any` to get the JSX in place.
export function GeneratorScreen(props: any) {
  const {
    currentView,
    setCurrentView,
    activeMode,
    setActiveMode,
    previewExists,
    setPreviewExists,
    mainContentRef,
    openSections,
    toggleSection,
    fontFamily,
    setFontFamily,
    availableFonts,
    availableStyles,
    selectedStyle,
    setSelectedStyle,
    actualAvailableFontsList,
    
    // Secondary font props
    secondaryFontEnabled,
    setSecondaryFontEnabled,
    secondaryFontLinked,
    setSecondaryFontLinked,
    toggleSecondaryFontLinked,
    secondaryWeightLinked,
    setSecondaryWeightLinked,
    toggleSecondaryWeightLinked,
    secondaryFontFamily,
    setSecondaryFontFamily,
    secondarySelectedStyle,
    setSecondarySelectedStyle,
    secondaryAvailableStyles,
    
    // Preview functionality
    previewFontFamily,
    isPreviewMode,
    startFontPreview,
    stopFontPreview,
    commitPreviewFont,
    getEffectiveFontFamily,
    
    // Weight preview functionality
    previewWeight,
    isWeightPreviewMode,
    startWeightPreview,
    stopWeightPreview,
    commitPreviewWeight,
    getEffectiveWeight,
    
    // Secondary preview functionality
    previewSecondaryFontFamily,
    isSecondaryPreviewMode,
    startSecondaryFontPreview,
    stopSecondaryFontPreview,
    commitSecondaryPreviewFont,
    getEffectiveSecondaryFontFamily,
    
    // Secondary weight preview functionality
    previewSecondaryWeight,
    isSecondaryWeightPreviewMode,
    startSecondaryWeightPreview,
    stopSecondaryWeightPreview,
    commitSecondaryPreviewWeight,
    getEffectiveSecondaryWeight,
    
    emit,
    showGoogleFonts,
    setShowGoogleFonts,
    desktop,
    setSettings,
    mobile,
    textMainSliderDotValues,
    ratioSliderDotValues,
    getScaleRatioDisplayText,
    lineHeightCurve,
    setLineHeightCurve,
    headlineDotValues,
    textLineHeightDotValues,
    letterSpacingCurve,
    setLetterSpacingCurve,
    letterSpacingDotValues,
    fineTunedStyles,
    roundingGridSize,
    setRoundingGridSize,
    lineHeightUnit,
    setLineHeightUnit,
    TYPOGRAPHY_SCALE_POINTS,
    getDisplayUIName,
    handleFineTuneChange,
    handleGridKeyDown,
    openGridFontStyleDropdownKey,
    setOpenGridFontStyleDropdownKey,
    gridDropdownsRef,
    styleVisibility,
    setStyleVisibility,
    isRoundingDropdownOpen,
    setIsRoundingDropdownOpen,
    roundingDropdownRef,
    activeLoadingCTA,
    isSpecimenLayoutListOpen,
    setIsSpecimenLayoutListOpen,
    selectedSpecimenPreset,
    setSelectedSpecimenPreset,
    specimenPresetOptions,
    selectedLayout,
    setSelectedLayout,
    isTextPresetListOpen,
    setIsTextPresetListOpen,
    textPresetDropdownContainerRef,
    selectedTextPreset,
    setSelectedTextPreset,
    textPresetOptions,
    setWaterfallText,
    colorMode,
    setColorMode,
    showSpecLabels,
    setShowSpecLabels,
    applyRoundingToSystem,
    handleGeneratePreview,
    handleCreateStyles,
    handleGenerateSpecimen,
    specimenLayoutDropdownContainerRef,
    IconComponent,
    RangeSliderComponent,
    CustomSingleSliderComponent,
    textSelectionButtonMode,
    setTextSelectionButtonMode,
    handleSelectOrResetClick,
    activeFlow,
    handleUpdateStyles,
    isStylesDropdownOpen,
    setIsStylesDropdownOpen,
    selectedStylesAction,
    setSelectedStylesAction,
    stylesDropdownContainerRef,
    isExportDropdownOpen,
    setIsExportDropdownOpen,
    exportDropdownContainerRef,
    namingConvention,
    setNamingConvention,
    namingConventionOptions,
    styleFontSources,
    onStyleFontSourceChange,
    onStyleWeightChange,
    // Grid font source mapping helper
    applyGridFontSourceMappings,
    // Reset grid overrides function
    handleResetGridOverrides,
    // --- ADDED: Manual edits tracking ---
    hasManualGridEdits,
    // --- END ADDED ---
    // --- ADDED: Pass calculated baseline system for manual edit detection ---
    calculatedBaselineSystem,
    getSliderAnchorLabels
  } = props;

  // Debounce logic for highlighting
  const highlightTimeoutRef = useRef<number | null>(null);

  // Layout guides notification helper
  const showLayoutGuidesNotification = () => {
    // Check if user has seen this before
    const hasSeenNotification = localStorage.getItem('stylegeek-layout-guides-notification');
    
    if (!hasSeenNotification) {
      // Send notification to main thread to show Figma notification
      emit('SHOW_LAYOUT_GUIDES_NOTIFICATION');
      
      // Remember that user has seen this
      localStorage.setItem('stylegeek-layout-guides-notification', 'true');
    }
  };

  // Debug helper for testing notifications (accessible from console)
  useEffect(() => {    
    (window as any).resetLayoutGuidesNotification = () => {
      localStorage.removeItem('stylegeek-layout-guides-notification');
      console.log('[Debug] Reset layout guides notification - will show on next grid enable');
    };
    (window as any).forceShowLayoutGuidesNotification = () => {
      console.log('[Debug] Force showing layout guides notification');
      emit('SHOW_LAYOUT_GUIDES_NOTIFICATION');
    };
  }, []);

  const handleStyleHover = (styleName: string | null) => {
    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
    }
    if (styleName) {
      highlightTimeoutRef.current = window.setTimeout(() => {
        emit('HIGHLIGHT_PREVIEW_STYLE_GROUP', { styleName });
      }, 150); // 150ms delay
    } else {
      emit('CLEAR_STYLE_HIGHLIGHTS');
    }
  };

  // --- NEW: Spacing Grid State ---
  const [spacingDesktopRatio, setSpacingDesktopRatio] = useState(1.5);
  const [spacingMobileRatio, setSpacingMobileRatio] = useState(1.333);
  const [spacingValues, setSpacingValues] = useState<{
    [key: string]: {
      name: string;
      desktop: number;
      mobile: number;
    };
  }>({
    '0': { name: '0', desktop: 0, mobile: 0 },
    '1': { name: '1', desktop: 8, mobile: 4 },
    '2': { name: '2', desktop: 12, mobile: 8 },
    '3': { name: '3', desktop: 16, mobile: 12 },
    '4': { name: '4', desktop: 24, mobile: 16 },
    '5': { name: '5', desktop: 32, mobile: 24 },
    '6': { name: '6', desktop: 48, mobile: 28 },
    '7': { name: '7', desktop: 64, mobile: 36 },
    '8': { name: '8', desktop: 96, mobile: 40 },
  });

  const handleSpacingChange = (key: string, property: 'name' | 'desktop' | 'mobile', value: string | number) => {
    setSpacingValues(prev => ({
      ...prev,
      [key]: { ...prev[key], [property]: value }
    }));
  };

  // Section spacing values
  const [sectionSpacingValues, setSectionSpacingValues] = useState<{
    [key: string]: {
      name: string;
      desktop: number;
      mobile: number;
    };
  }>({
    'none': { name: 'none', desktop: 0, mobile: 0 },
    'small': { name: 'small', desktop: 80, mobile: 48 },
    'main': { name: 'main', desktop: 112, mobile: 64 },
    'large': { name: 'large', desktop: 160, mobile: 88 },
    'page-top': { name: 'page-top', desktop: 224, mobile: 112 },
  });

  const handleSectionSpacingChange = (key: string, property: 'name' | 'desktop' | 'mobile', value: string | number) => {
    setSectionSpacingValues(prev => ({
      ...prev,
      [key]: { ...prev[key], [property]: value }
    }));
  };

  // Auto-calculate spacing values when ratios or base sizes change
  useEffect(() => {
    const calculateSpacing = (step: number, ratio: number, baseSize: number) => {
      if (step === 0) return 0;
      const base = baseSize / 2;
      return Math.round(base * Math.pow(ratio, step - 1));
    };

    Object.keys(spacingValues).forEach(key => {
      const step = parseInt(key);
      const desktopValue = calculateSpacing(step, spacingDesktopRatio, desktop.baseSize);
      const mobileValue = calculateSpacing(step, spacingMobileRatio, mobile.baseSize);
      
      handleSpacingChange(key, 'desktop', desktopValue);
      handleSpacingChange(key, 'mobile', mobileValue);
    });
  }, [spacingDesktopRatio, spacingMobileRatio, desktop.baseSize, mobile.baseSize]);

  // NEW: Distribution slider state
  const [desktopSpacingDistribution, setDesktopSpacingDistribution] = useState<number[]>([
    8, 12, 16, 24, 32, 48, 64, 96 // Default values for 1-8
  ]);
  const [mobileSpacingDistribution, setMobileSpacingDistribution] = useState<number[]>([
    4, 8, 12, 16, 24, 28, 36, 40 // Default values for 1-8
  ]);

  // Section spacing distribution state (4 values: small, main, large, page-top)
  const [desktopSectionSpacingDistribution, setDesktopSectionSpacingDistribution] = useState<number[]>([
    80, 112, 160, 224 // Default values for small-page-top
  ]);
  const [mobileSectionSpacingDistribution, setMobileSectionSpacingDistribution] = useState<number[]>([
    48, 64, 88, 112 // Default values for small-page-top
  ]);

  // Margin state
  const [marginSelectedVariable, setMarginSelectedVariable] = useState<string>("3"); // Default to variable "3"
  const [marginCustomMax, setMarginCustomMax] = useState<number>(24);
  const [marginCustomMin, setMarginCustomMin] = useState<number>(16);

  // Gutter state
  const [gutterSelectedVariable, setGutterSelectedVariable] = useState<string>("2"); // Default to variable "2"
  const [gutterCustomMax, setGutterCustomMax] = useState<number>(16);
  const [gutterCustomMin, setGutterCustomMin] = useState<number>(12);

  // Auto-calculate distribution when ratio changes (preserve endpoints, fit curve)
  useEffect(() => {
    setDesktopSpacingDistribution(prev => {
      const minVal = prev[0];
      const maxVal = prev[7];
      
      if (spacingDesktopRatio === 1.0) {
        // Linear distribution: evenly spaced values
        return Array.from({ length: 8 }, (_, i) => 
          Math.round(minVal + (maxVal - minVal) * (i / 7))
        );
      } else {
        // Generate ideal ratio-based curve
        const idealCurve = Array.from({ length: 8 }, (_, i) => Math.pow(spacingDesktopRatio, i));
        const idealMin = idealCurve[0];
        const idealMax = idealCurve[7];
        
        // Fit/normalize the curve to current endpoints
        return idealCurve.map(val => {
          const normalizedValue = (val - idealMin) / (idealMax - idealMin);
          return Math.round(minVal + normalizedValue * (maxVal - minVal));
        });
      }
    });
  }, [spacingDesktopRatio]);

  useEffect(() => {
    setMobileSpacingDistribution(prev => {
      const minVal = prev[0];
      const maxVal = prev[7];
      
      if (spacingMobileRatio === 1.0) {
        // Linear distribution: evenly spaced values
        return Array.from({ length: 8 }, (_, i) => 
          Math.round(minVal + (maxVal - minVal) * (i / 7))
        );
      } else {
        // Generate ideal ratio-based curve
        const idealCurve = Array.from({ length: 8 }, (_, i) => Math.pow(spacingMobileRatio, i));
        const idealMin = idealCurve[0];
        const idealMax = idealCurve[7];
        
        // Fit/normalize the curve to current endpoints
        return idealCurve.map(val => {
          const normalizedValue = (val - idealMin) / (idealMax - idealMin);
          return Math.round(minVal + normalizedValue * (maxVal - minVal));
        });
      }
    });
  }, [spacingMobileRatio]);

  // Auto-calculate section spacing distribution when ratio changes (4 values: small-page-top)
  useEffect(() => {
    setDesktopSectionSpacingDistribution(prev => {
      const minVal = prev[0];
      const maxVal = prev[3]; // 4 values, so last index is 3
      
      if (spacingDesktopRatio === 1.0) {
        // Linear distribution: evenly spaced values
        return Array.from({ length: 4 }, (_, i) => 
          Math.round(minVal + (maxVal - minVal) * (i / 3))
        );
      } else {
        // Generate ideal ratio-based curve
        const idealCurve = Array.from({ length: 4 }, (_, i) => Math.pow(spacingDesktopRatio, i));
        const idealMin = idealCurve[0];
        const idealMax = idealCurve[3];
        
        // Fit/normalize the curve to current endpoints
        return idealCurve.map(val => {
          const normalizedValue = (val - idealMin) / (idealMax - idealMin);
          return Math.round(minVal + normalizedValue * (maxVal - minVal));
        });
      }
    });
  }, [spacingDesktopRatio]);

  useEffect(() => {
    setMobileSectionSpacingDistribution(prev => {
      const minVal = prev[0];
      const maxVal = prev[3]; // 4 values, so last index is 3
      
      if (spacingMobileRatio === 1.0) {
        // Linear distribution: evenly spaced values
        return Array.from({ length: 4 }, (_, i) => 
          Math.round(minVal + (maxVal - minVal) * (i / 3))
        );
      } else {
        // Generate ideal ratio-based curve
        const idealCurve = Array.from({ length: 4 }, (_, i) => Math.pow(spacingMobileRatio, i));
        const idealMin = idealCurve[0];
        const idealMax = idealCurve[3];
        
        // Fit/normalize the curve to current endpoints
        return idealCurve.map(val => {
          const normalizedValue = (val - idealMin) / (idealMax - idealMin);
          return Math.round(minVal + normalizedValue * (maxVal - minVal));
        });
      }
    });
  }, [spacingMobileRatio]);
  // --- END NEW ---





  return (
    <Fragment>
      {/* --- Header Tabs Section --- */}
      <HeaderTabsSection 
        currentView={currentView}
        setCurrentView={setCurrentView}
        activeMode={activeMode}
        setActiveMode={setActiveMode}
        setPreviewExists={setPreviewExists}
        IconComponent={IconComponent} // Pass the Icon component from ui.tsx
        onSavePreset={props.onSavePreset} // Pass the save preset handler
      />
      {/* --- End Header Tabs Section --- */}

      {/* --- Main UI Content --- Wrap everything below header in a main content div --- */}
      <div class="main-content" ref={mainContentRef}> {/* Attach ref here */}



        {/* --- NEW: Font Section --- */}
     <FontControlSection
      isOpen={openSections.font}
      onToggleOpen={() => toggleSection('font')}
      IconComponent={IconComponent}
      fontFamily={fontFamily}
      setFontFamily={setFontFamily}
      availableFonts={availableFonts}
      availableStyles={(() => {
        // Dynamic computation: get weights for the actual effective primary font
        const effectivePrimaryFont = getEffectiveFontFamily();
        const primaryWeights = actualAvailableFontsList
          .filter((f: any) => f.family === effectivePrimaryFont)
          .map((f: any) => f.style);
        return primaryWeights.length > 0 ? primaryWeights : ['Regular'];
      })()}
      selectedStyle={selectedStyle}
      setSelectedStyle={setSelectedStyle}
      emit={emit}
      showGoogleFonts={showGoogleFonts}
      setShowGoogleFonts={setShowGoogleFonts}
      previewExists={previewExists}
      textSelectionButtonMode={textSelectionButtonMode}
      handleSelectOrResetClick={handleSelectOrResetClick}
      activeFlow={activeFlow}
      // Preview functionality
      previewFontFamily={previewFontFamily}
      isPreviewMode={isPreviewMode}
      startFontPreview={startFontPreview}
      stopFontPreview={stopFontPreview}
      commitPreviewFont={commitPreviewFont}
      getEffectiveFontFamily={getEffectiveFontFamily}
      // Weight preview functionality
      previewWeight={previewWeight}
      isWeightPreviewMode={isWeightPreviewMode}
      startWeightPreview={startWeightPreview}
      stopWeightPreview={stopWeightPreview}
      commitPreviewWeight={commitPreviewWeight}
      getEffectiveWeight={getEffectiveWeight}
    />
        {/* --- END NEW: Font Section --- */}

        {/* --- Max Spacing Distribution (Desktop) --- */}
        <SpacingDistributionMaxSection
          isOpen={openSections.spacingDistMax || false}
          onToggleOpen={() => toggleSection('spacingDistMax')}
          desktopBaseSize={desktop.baseSize}
          desktopRatio={spacingDesktopRatio}
          setDesktopRatio={setSpacingDesktopRatio}
          spacingValues={desktopSpacingDistribution}
          onSpacingValuesChange={setDesktopSpacingDistribution}
          sectionSpacingValues={desktopSectionSpacingDistribution}
          onSectionSpacingValuesChange={setDesktopSectionSpacingDistribution}
          IconComponent={IconComponent}
          RangeSliderComponent={RangeSliderComponent}
        />

        {/* --- Min Spacing Distribution (Mobile) --- */}
        <SpacingDistributionMinSection
          isOpen={openSections.spacingDistMin || false}
          onToggleOpen={() => toggleSection('spacingDistMin')}
          mobileBaseSize={mobile.baseSize}
          mobileRatio={spacingMobileRatio}
          setMobileRatio={setSpacingMobileRatio}
          spacingValues={mobileSpacingDistribution}
          onSpacingValuesChange={setMobileSpacingDistribution}
          sectionSpacingValues={mobileSectionSpacingDistribution}
          onSectionSpacingValuesChange={setMobileSectionSpacingDistribution}
          IconComponent={IconComponent}
          RangeSliderComponent={RangeSliderComponent}
        />

        {/* --- Margin Section --- */}
        <MarginSection
          selectedVariable={marginSelectedVariable}
          setSelectedVariable={setMarginSelectedVariable}
          customMaxValue={marginCustomMax}
          setCustomMaxValue={setMarginCustomMax}
          customMinValue={marginCustomMin}
          setCustomMinValue={setMarginCustomMin}
          spacingVariables={desktopSpacingDistribution}
          minSpacingVariables={mobileSpacingDistribution}
          isOpen={openSections.margin || false}
          onToggleOpen={() => toggleSection('margin')}
          IconComponent={IconComponent}
          CustomSingleSliderComponent={CustomSingleSliderComponent}
        />

        {/* --- Gutter Section --- */}
        <GutterSection
          selectedVariable={gutterSelectedVariable}
          setSelectedVariable={setGutterSelectedVariable}
          customMaxValue={gutterCustomMax}
          setCustomMaxValue={setGutterCustomMax}
          customMinValue={gutterCustomMin}
          setCustomMinValue={setGutterCustomMin}
          spacingVariables={desktopSpacingDistribution}
          minSpacingVariables={mobileSpacingDistribution}
          isOpen={openSections.gutter || false}
          onToggleOpen={() => toggleSection('gutter')}
          IconComponent={IconComponent}
          CustomSingleSliderComponent={CustomSingleSliderComponent}
        />

        {/* --- Variables Section --- */}
        <SpacingGridSection
          isOpen={openSections.spacing || false}
          onToggleOpen={() => toggleSection('spacing')}
          IconComponent={IconComponent}
          spacingValues={spacingValues}
          onSpacingChange={handleSpacingChange}
          sectionSpacingValues={sectionSpacingValues}
          onSectionSpacingChange={handleSectionSpacingChange}
        />

      </div>
      {/* --- Footer Structure --- */}
      <FooterSection
        currentView={currentView}
        activeLoadingCTA={activeLoadingCTA}
        isSpecimenLayoutListOpen={isSpecimenLayoutListOpen}
        setIsSpecimenLayoutListOpen={setIsSpecimenLayoutListOpen}
        selectedSpecimenPreset={selectedSpecimenPreset}
        setSelectedSpecimenPreset={setSelectedSpecimenPreset}
        specimenPresetOptions={specimenPresetOptions}
        activeMode={activeMode}
        selectedLayout={selectedLayout}
        setSelectedLayout={setSelectedLayout}
        isTextPresetListOpen={isTextPresetListOpen}
        setIsTextPresetListOpen={setIsTextPresetListOpen}
        textPresetDropdownContainerRef={textPresetDropdownContainerRef}
        selectedTextPreset={selectedTextPreset}
        setSelectedTextPreset={setSelectedTextPreset}
        textPresetOptions={textPresetOptions}
        setWaterfallText={setWaterfallText}
        colorMode={colorMode}
        setColorMode={setColorMode}
        showSpecLabels={showSpecLabels}
        setShowSpecLabels={setShowSpecLabels}
        previewExists={previewExists}
        roundingGridSize={roundingGridSize}
        fineTunedStyles={fineTunedStyles}
        selectedStyle={selectedStyle}
        availableStyles={availableStyles}
        desktopScaleRatio={desktop.scaleRatio}
        mobileScaleRatio={mobile.scaleRatio}
        applyRoundingToSystem={applyRoundingToSystem}
        handleGeneratePreview={handleGeneratePreview}
        handleCreateStyles={handleCreateStyles}
        handleUpdateStyles={handleUpdateStyles}
        handleGenerateSpecimen={handleGenerateSpecimen}
        emit={emit}
        IconComponent={IconComponent}
        specimenLayoutDropdownContainerRef={specimenLayoutDropdownContainerRef}
        styleVisibility={styleVisibility}
        activeFlow={activeFlow}
        isStylesDropdownOpen={isStylesDropdownOpen}
        setIsStylesDropdownOpen={setIsStylesDropdownOpen}
        selectedStylesAction={selectedStylesAction}
        setSelectedStylesAction={setSelectedStylesAction}
        stylesDropdownContainerRef={stylesDropdownContainerRef}
        isExportDropdownOpen={isExportDropdownOpen}
        setIsExportDropdownOpen={setIsExportDropdownOpen}
        exportDropdownContainerRef={exportDropdownContainerRef}
        showGrid={roundingGridSize > 0}
        lineHeightUnit={lineHeightUnit}
      />
      {/* --- End Footer Structure --- */}
    </Fragment>
  );
} 