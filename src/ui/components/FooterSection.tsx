import { h, Fragment, ComponentType } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
// import { StateUpdater } from "preact/hooks"; // No longer directly using StateUpdater type here
import { TargetedEvent } from 'preact/compat';
import { TypographyStyle, TypographySystem, PreviewLayoutType } from "../../core/types"; // Assuming types.ts is in the parent directory
import { on } from "@create-figma-plugin/utilities";
// import { useClickOutside } from '../hooks/useClickOutside'; // <<< REMOVING THIS HOOK

// Assuming IconProps is defined elsewhere (e.g., in ui.tsx or a shared types file)
// For now, a basic placeholder if not imported directly.
// It's better if Icon component and its props are centrally defined and imported.
interface IconProps { name: string; size: number; className?: string; }

interface TextPresetOption {
  label: string;
  value: string;
}

// Define more explicit function types for state setters
type BooleanSetter = (value: boolean | ((prevState: boolean) => boolean)) => void;
type StringSetter = (value: string | ((prevState: string) => string)) => void;
type PreviewLayoutTypeSetter = (value: PreviewLayoutType | ((prevState: PreviewLayoutType) => PreviewLayoutType)) => void;
type ColorModeSetter = (value: 'light' | 'dark' | ((prevState: 'light' | 'dark') => 'light' | 'dark')) => void;

export interface FooterSectionProps {
  currentView: 'landing' | 'main' | 'frame' | 'scanResults' | 'textInput' | 'textStyleAssignment';
  activeLoadingCTA: string | null;
  isSpecimenLayoutListOpen: boolean;
  setIsSpecimenLayoutListOpen: BooleanSetter;
  selectedSpecimenPreset: string;
  setSelectedSpecimenPreset: StringSetter;
  specimenPresetOptions: string[];
  activeMode: 'desktop' | 'mobile';
  selectedLayout: PreviewLayoutType;
  setSelectedLayout: PreviewLayoutTypeSetter;
  isTextPresetListOpen: boolean;
  setIsTextPresetListOpen: BooleanSetter;
  textPresetDropdownContainerRef: any; // Consider more specific type if possible h.RefObject<HTMLDivElement>
  selectedTextPreset: string;
  setSelectedTextPreset: StringSetter;
  textPresetOptions: TextPresetOption[];
  setWaterfallText: StringSetter;
  colorMode: 'light' | 'dark';
  setColorMode: ColorModeSetter;
  showSpecLabels: boolean;
  setShowSpecLabels: BooleanSetter;
  previewExists: boolean;
  roundingGridSize: number;
  fineTunedStyles: TypographySystem;
  selectedStyle: string;
  availableStyles: string[];
  desktopScaleRatio: number;
  mobileScaleRatio: number;
  applyRoundingToSystem: (system: TypographySystem, gridSize?: number) => TypographySystem;
  handleGeneratePreview: (layoutType?: PreviewLayoutType) => void;
  handleCreateStyles: () => void;
  handleUpdateStyles: () => void;
  handleGenerateSpecimen: () => void; // For Specimen Waterfall option
  emit: (name: string, ...args: any[]) => void; // General emit function
  IconComponent: ComponentType<IconProps>; // Pass Icon component itself
  specimenLayoutDropdownContainerRef: any; // h.RefObject<HTMLDivElement>
  styleVisibility: { [key: string]: boolean }; // <<< ADDED
  activeFlow: 'generator' | 'textInput' | 'textStyleAssignment' | 'designSystemImport' | 'smart-match'; // <<< ADDED
  isStylesDropdownOpen: boolean; // <<< ADDED
  setIsStylesDropdownOpen: BooleanSetter; // <<< ADDED
  selectedStylesAction: 'Create Variables' | 'Update Variables'; // <<< ADDED
  setSelectedStylesAction: (action: 'Create Variables' | 'Update Variables') => void; // <<< ADDED
  stylesDropdownContainerRef: any; // <<< ADDED
  showGrid: boolean; // ADDED: Grid overlay state
  lineHeightUnit: 'percent' | 'px'; // ADDED: Line height unit
  // Export dropdown state
  isExportDropdownOpen: boolean;
  setIsExportDropdownOpen: BooleanSetter;
  exportDropdownContainerRef: any;
}

export function FooterSection({
  currentView,
  activeLoadingCTA,
  isSpecimenLayoutListOpen,
  setIsSpecimenLayoutListOpen,
  selectedSpecimenPreset,
  setSelectedSpecimenPreset,
  specimenPresetOptions,
  activeMode,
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
  previewExists,
  roundingGridSize,
  fineTunedStyles,
  selectedStyle,
  availableStyles,
  desktopScaleRatio,
  mobileScaleRatio,
  applyRoundingToSystem,
  handleGeneratePreview,
  handleCreateStyles,
  handleUpdateStyles,
  handleGenerateSpecimen,
  emit,
  IconComponent,
  specimenLayoutDropdownContainerRef,
  styleVisibility, // <<< ADDED
  activeFlow, // <<< ADDED
  isStylesDropdownOpen, // <<< ADDED
  setIsStylesDropdownOpen, // <<< ADDED
  selectedStylesAction, // <<< ADDED
  setSelectedStylesAction, // <<< ADDED
  stylesDropdownContainerRef, // <<< ADDED
  showGrid, // ADDED: Grid overlay state
  lineHeightUnit, // ADDED: Line height unit
  // Export dropdown props
  isExportDropdownOpen,
  setIsExportDropdownOpen,
  exportDropdownContainerRef,
}: FooterSectionProps) {

  // --- NEW: Text generation loading state ---
  const [isGeneratingText, setIsGeneratingText] = useState(false);
  
  // --- NEW: Auto-play state ---
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const autoPlayTimerRef = useRef<number | null>(null);
  const AUTO_PLAY_INTERVAL = 3000; // 3 seconds between generations

  // Listen for text generation events
  useEffect(() => {
    const startListener = on('TEXT_GENERATION_START', () => {
      console.log('[FooterSection] Text generation started');
      setIsGeneratingText(true);
    });
    const completeListener = on('TEXT_GENERATION_COMPLETE', () => {
      console.log('[FooterSection] Text generation completed');
      setIsGeneratingText(false);
    });
    
    return () => {
      startListener();
      completeListener();
    };
  }, []);

  // Auto-play effect
  useEffect(() => {
    if (isAutoPlaying && !isGeneratingText) {
      console.log('[FooterSection] Starting auto-play timer');
      autoPlayTimerRef.current = window.setTimeout(() => {
        console.log('[FooterSection] Auto-play: generating text');
        emit('UPDATE_SPECIMEN_HEADING');
      }, AUTO_PLAY_INTERVAL);
    } else {
      // Clear timer when paused or generating
      if (autoPlayTimerRef.current) {
        console.log('[FooterSection] Clearing auto-play timer');
        clearTimeout(autoPlayTimerRef.current);
        autoPlayTimerRef.current = null;
      }
    }

    // Cleanup on unmount
    return () => {
      if (autoPlayTimerRef.current) {
        clearTimeout(autoPlayTimerRef.current);
        autoPlayTimerRef.current = null;
      }
    };
  }, [isAutoPlaying, isGeneratingText, emit]);

  // Clean up timer when component unmounts
  useEffect(() => {
    return () => {
      if (autoPlayTimerRef.current) {
        clearTimeout(autoPlayTimerRef.current);
        autoPlayTimerRef.current = null;
      }
    };
  }, []);
  // --- END NEW ---

  // --- NEW: More robust outside click handling for Specimen Layout dropdown ---
  const specimenTriggerRef = useRef<HTMLDivElement>(null); // Ref for the trigger

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        isSpecimenLayoutListOpen &&
        specimenLayoutDropdownContainerRef.current &&
        !specimenLayoutDropdownContainerRef.current.contains(event.target as Node) &&
        specimenTriggerRef.current &&
        !specimenTriggerRef.current.contains(event.target as Node)
      ) {
        setIsSpecimenLayoutListOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isSpecimenLayoutListOpen, specimenLayoutDropdownContainerRef, setIsSpecimenLayoutListOpen]);
  // --- END NEW ---

  // --- NEW: Outside click handling for Styles dropdown ---
  const stylesTriggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        isStylesDropdownOpen &&
        stylesDropdownContainerRef.current &&
        !stylesDropdownContainerRef.current.contains(event.target as Node) &&
        stylesTriggerRef.current &&
        !stylesTriggerRef.current.contains(event.target as Node)
      ) {
        setIsStylesDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isStylesDropdownOpen, stylesDropdownContainerRef, setIsStylesDropdownOpen]);
  // --- END NEW ---

  // --- NEW: Outside click handling for Export dropdown ---
  const exportTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        isExportDropdownOpen &&
        exportDropdownContainerRef.current &&
        !exportDropdownContainerRef.current.contains(event.target as Node) &&
        exportTriggerRef.current &&
        !exportTriggerRef.current.contains(event.target as Node)
      ) {
        setIsExportDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isExportDropdownOpen, exportDropdownContainerRef, setIsExportDropdownOpen]);
  // --- END NEW ---

  const generateButtonText = selectedLayout === 'cleanWaterfall' ? 'Create Waterfall'
                           : selectedLayout === 'structuredText' ? 'Create Article'
                           : 'Create Frame';

  const stylesActionOptions = ["Create Variables", "Update Variables"];
  const stylesActionHandler = selectedStylesAction === "Update Variables" ? handleUpdateStyles 
                             : handleCreateStyles; // Create Variables
  const stylesLoadingCTA = selectedStylesAction === "Update Variables" ? 'update' : 'create';

  // Export functions
  const downloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportAsCSS = () => {
    const systemToExport = roundingGridSize > 0 ? applyRoundingToSystem(fineTunedStyles, roundingGridSize) : fineTunedStyles;
    const css = `:root {\n${Object.entries(systemToExport)
      .filter(([key]) => styleVisibility[key] !== false) // Only export visible styles
      .map(([key, style]) => 
        `  --font-size-${key}: ${style.size}px;\n  --line-height-${key}: ${style.lineHeight};\n  --letter-spacing-${key}: ${style.letterSpacing}px;`
      ).join('\n')}\n}`;
    downloadFile('typography.css', css);
    setIsExportDropdownOpen(false);
  };

  const exportAsJSON = () => {
    const systemToExport = roundingGridSize > 0 ? applyRoundingToSystem(fineTunedStyles, roundingGridSize) : fineTunedStyles;
    const filtered = Object.fromEntries(
      Object.entries(systemToExport).filter(([key]) => styleVisibility[key] !== false)
    );
    const json = JSON.stringify(filtered, null, 2);
    downloadFile('typography.json', json);
    setIsExportDropdownOpen(false);
  };

  const exportAsTailwind = () => {
    const systemToExport = roundingGridSize > 0 ? applyRoundingToSystem(fineTunedStyles, roundingGridSize) : fineTunedStyles;
    const fontSize = Object.fromEntries(
      Object.entries(systemToExport)
        .filter(([key]) => styleVisibility[key] !== false)
        .map(([key, style]) => [key, `${style.size}px`])
    );
    const config = `module.exports = {\n  theme: {\n    extend: {\n      fontSize: ${JSON.stringify(fontSize, null, 6)}\n    }\n  }\n}`;
    downloadFile('tailwind.config.js', config);
    setIsExportDropdownOpen(false);
  };

  const exportAsSCSS = () => {
    const systemToExport = roundingGridSize > 0 ? applyRoundingToSystem(fineTunedStyles, roundingGridSize) : fineTunedStyles;
    const scss = Object.entries(systemToExport)
      .filter(([key]) => styleVisibility[key] !== false)
      .map(([key, style]) => 
        `$font-size-${key}: ${style.size}px;\n$line-height-${key}: ${style.lineHeight};\n$letter-spacing-${key}: ${style.letterSpacing}px;`
      ).join('\n');
    downloadFile('typography.scss', scss);
    setIsExportDropdownOpen(false);
  };

  const exportOptions = [
    { label: 'CSS Variables', handler: exportAsCSS },
    { label: 'JSON Data', handler: exportAsJSON },
    { label: 'Tailwind Config', handler: exportAsTailwind },
    { label: 'SCSS Variables', handler: exportAsSCSS },
  ];

  // Use the custom hook for the Text Preset dropdown - This one seems to be un-used for now.
  // We'll leave it in case it's for a future feature.
  /*
  useClickOutside(textPresetDropdownContainerRef, () => {
    if (isTextPresetListOpen) {
      setIsTextPresetListOpen(false);
    }
  }, isTextPresetListOpen);
  */

  return (
    <div className="footer-fixed">
      {currentView === 'main' && (
        <Fragment>
          {/* Top Row: Preview Type Dropdown + Generate/Create Buttons */}
          <div className="footer-row footer-top-row">
            {/* Buttons - The button group will now take full width */}
            <div className="footer-button-group">
              <div className="combo-input">
                <div className="combo-input-value" onClick={() => handleGeneratePreview()}>
                  {generateButtonText}
                </div>
                <div 
                  ref={specimenTriggerRef}
                  className="combo-input-trigger" 
                  onClick={(e: TargetedEvent<HTMLElement, Event>) => { e.stopPropagation(); setIsSpecimenLayoutListOpen(!isSpecimenLayoutListOpen); }}>
                  {activeLoadingCTA === 'generate' ? (
                    <IconComponent name="loading-small-24" size={24} className="loading-svg" />
                  ) : (
                    <IconComponent name="chevron-down-24" size={24} />
                  )}
                </div>
                {/* Move dropdown list inside combo-input */}
      {currentView === 'main' && isSpecimenLayoutListOpen && (
        <div 
                    ref={specimenLayoutDropdownContainerRef}
                    className="dropdown-list dropdown-list--opens-up combo-button__dropdown-list" 
                    onMouseDown={(e: TargetedEvent<HTMLDivElement, MouseEvent>) => { e.preventDefault(); e.stopPropagation(); }}
        >
          <div class="dropdown-items-container">
            {specimenPresetOptions.map(presetName => {
              const isDisabled = activeMode === 'mobile' && presetName === "Waterfall";
              return (
                <button 
                  key={presetName}
                  className={`dropdown-item ${selectedSpecimenPreset === presetName ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
                  disabled={isDisabled}
                  onClick={(e: TargetedEvent<HTMLButtonElement, MouseEvent>) => { 
                    e.stopPropagation(); 
                    if (!isDisabled) {
                      setSelectedSpecimenPreset(presetName);
                      
                      // Determine layout type and immediately create preview
                      let layoutType: PreviewLayoutType;
                      if (presetName === "Specimen") layoutType = "specimenCompact";
                      else if (presetName === "Waterfall") layoutType = "cleanWaterfall";
                      else if (presetName === "Article") layoutType = "structuredText";
                      else layoutType = "specimenCompact"; // fallback
                      
                      setSelectedLayout(layoutType);
                      setIsSpecimenLayoutListOpen(false); 
                      console.log("[FooterSection] Specimen layout dropdown item clicked, preset: ", presetName);
                      
                      // Immediately create the preview with the selected layout type
                      handleGeneratePreview(layoutType);
                    }
                  }}
                >
                  <span class="dropdown-item-text-content">{presetName}</span>
                </button>
              );
            })}
          </div>
        </div>
                )}
              </div>
              <div className="combo-input">
                <div className="combo-input-value" onClick={stylesActionHandler}>
                  {selectedStylesAction}
                </div>
                <div 
                  ref={stylesTriggerRef}
                  className="combo-input-trigger" 
                  onClick={(e: TargetedEvent<HTMLElement, Event>) => { e.stopPropagation(); setIsStylesDropdownOpen(!isStylesDropdownOpen); }}>
                  {activeLoadingCTA === stylesLoadingCTA ? (
                    <IconComponent name="loading-small-24" size={24} className="loading-svg" />
                  ) : (
                    <IconComponent name="chevron-down-24" size={24} />
                  )}
                </div>
                {/* Styles dropdown list */}
                {currentView === 'main' && isStylesDropdownOpen && (
                  <div 
                    ref={stylesDropdownContainerRef}
                    className="dropdown-list dropdown-list--opens-up combo-button__dropdown-list" 
                    onMouseDown={(e: TargetedEvent<HTMLDivElement, MouseEvent>) => { e.preventDefault(); e.stopPropagation(); }}
                  >
                    <div class="dropdown-items-container">
                      {stylesActionOptions.map(actionName => (
                        <button 
                          key={actionName}
                          className={`dropdown-item ${selectedStylesAction === actionName ? 'selected' : ''}`}
                          onClick={(e: TargetedEvent<HTMLButtonElement, MouseEvent>) => { 
                            e.stopPropagation(); 
                            setSelectedStylesAction(actionName as 'Create Variables' | 'Update Variables');
                            setIsStylesDropdownOpen(false); 
                            console.log("[FooterSection] Styles action dropdown item clicked:", actionName);
                            
                            // Immediately trigger the action
                            if (actionName === "Update Variables") {
                              handleUpdateStyles();
                            } else {
                              handleCreateStyles();
                            }
                          }}
                        >
                          <span class="dropdown-item-text-content">{actionName}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Fragment>
      )}

      {currentView === 'main' && isTextPresetListOpen && (
        <div 
          ref={textPresetDropdownContainerRef} // Ref is on the list itself
          className="dropdown-list dropdown-list--opens-up" 
          onMouseDown={(e: TargetedEvent<HTMLDivElement, MouseEvent>) => e.preventDefault()}
        >
          <div class="dropdown-items-container">
            {textPresetOptions.map(option => (
              <button 
                key={option.label}
                className={`dropdown-item ${selectedTextPreset === option.label ? 'selected' : ''}`}
                onMouseDown={() => {
                  setSelectedTextPreset(option.label);
                  setWaterfallText(option.value); 
                  emit('UPDATE_SPECIMEN_HEADING_WITH_TEXT', { text: option.value });
                  setIsTextPresetListOpen(false);
                  if ((selectedLayout === "cleanWaterfall" || selectedSpecimenPreset === "Specimen Waterfall") && previewExists) {
                    handleGenerateSpecimen(); 
                  }
                }}
              >
                <span class="dropdown-item-text-content">{option.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Row: Toggles + @Traits Label - Only show if currentView is 'main' */}
      {currentView === 'main' && (
        <div className="footer-row footer-bottom-row">
          <div className="footer-button-group footer-secondary-button-group">
            <button
              className="button-secondary-new with-icon"
              disabled={isGeneratingText}
              onClick={() => {
                console.log("Auto-play button clicked - toggling state");
                if (isAutoPlaying) {
                  // Pause auto-play
                  setIsAutoPlaying(false);
                  console.log('[FooterSection] Auto-play paused');
                } else {
                  // Start auto-play and generate first text immediately
                  setIsAutoPlaying(true);
                  console.log('[FooterSection] Auto-play started');
                emit('UPDATE_SPECIMEN_HEADING'); 
                }
              }}
            >
              {isGeneratingText ? (
                <IconComponent name="loading-small-24" size={24} className="loading-svg" />
              ) : isAutoPlaying ? (
                <IconComponent name="updates-24" size={24} />
              ) : (
              <IconComponent name="updates-24" size={24} />
              )}
              {isGeneratingText ? "Generating..." : isAutoPlaying ? "Pause text" : "Play text"}
            </button>
            <button
              className="button-secondary-new"
              onClick={() => {
                const newMode = colorMode === "dark" ? "light" : "dark";
                setColorMode(newMode);
                emit("COLOR_MODE_CHANGED", { mode: newMode });
              }}
            >
              {colorMode === "dark" ? "Light" : "Dark"}
            </button>
            <button
              className="button-secondary-new"
              onClick={() => {
                const isChecked = !showSpecLabels;
                setShowSpecLabels(isChecked);
                const systemToUpdate = roundingGridSize > 0 ? applyRoundingToSystem(fineTunedStyles, roundingGridSize) : fineTunedStyles;
                if (previewExists) {
                  emit("UPDATE_PREVIEW", {
                    typeSystem: systemToUpdate,
                    selectedStyle,
                    showSpecLabels: isChecked, 
                    styleVisibility: styleVisibility,
                    availableStyles,
                    activeMode, 
                    activeScaleRatio: activeMode === 'desktop' ? desktopScaleRatio : mobileScaleRatio,
                    showGrid: showGrid, // Use the actual grid state
                    roundingGridSize: roundingGridSize || 0, // Use current rounding grid size
                    lineHeightUnit, // FIXED: Use actual line height unit setting
                    // CRITICAL: Include font parameters for decorative elements
                    // NOTE: FooterSection doesn't have access to effective font functions, so using basic values
                    baseFontFamily: undefined, // FooterSection doesn't have access to font state
                    secondaryFontFamily: undefined, // FooterSection doesn't have access to secondary font state  
                    secondaryFontStyle: undefined, // FooterSection doesn't have access to effective weights
                  });
                }
              }}
            >
              {showSpecLabels ? "Hide specs" : "View specs"}
            </button>
          </div>
          <div style={{ position: 'relative' }}>
            <button
              ref={exportTriggerRef}
              className="button-secondary-new with-icon"
              onClick={(e: TargetedEvent<HTMLButtonElement, Event>) => { 
                e.stopPropagation(); 
                setIsExportDropdownOpen(!isExportDropdownOpen); 
              }}
            >
              <IconComponent name="export-small-24" size={24} />
              Export
            </button>
            {/* Export dropdown list */}
            {isExportDropdownOpen && (
              <div 
                ref={exportDropdownContainerRef}
                className="dropdown-list dropdown-list--opens-up export-dropdown-list" 
                onMouseDown={(e: TargetedEvent<HTMLDivElement, MouseEvent>) => { e.preventDefault(); e.stopPropagation(); }}
              >
                <div class="dropdown-items-container">
                  {exportOptions.map(option => (
                    <button 
                      key={option.label}
                      className="dropdown-item"
                      onClick={(e: TargetedEvent<HTMLButtonElement, MouseEvent>) => { 
                        e.stopPropagation(); 
                        option.handler();
                        console.log(`[FooterSection] Export option clicked: ${option.label}`);
                      }}
                    >
                      <span class="dropdown-item-text-content">{option.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
} 