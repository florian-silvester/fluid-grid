import { h } from "preact";
import { TargetedEvent } from 'preact/compat';
import { useState, useMemo, useRef, useEffect } from "preact/hooks"; 

// Assuming Icon is exported from ui.tsx or a central export point and passed as IconComponent
// import { Icon } from "../ui"; 

interface SecondaryFontControlSectionProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  IconComponent: ({ name, className, size }: { name: string; className?: string; size?: number; }) => preact.JSX.Element;
  
  // Secondary font specific props
  secondaryFontEnabled: boolean;
  setSecondaryFontEnabled: (enabled: boolean) => void;
  secondaryFontLinked: boolean;
  setSecondaryFontLinked: (linked: boolean) => void;
  toggleSecondaryFontLinked: () => void;
  secondaryWeightLinked: boolean;
  setSecondaryWeightLinked: (linked: boolean) => void;
  toggleSecondaryWeightLinked: () => void;
  secondaryFontFamily: string;
  setSecondaryFontFamily: (family: string) => void;
  secondarySelectedStyle: string;
  setSecondarySelectedStyle: (style: string) => void;
  
  // Shared props
  emit: (eventName: string, payload?: any) => void;
  availableFonts: string[];
  secondaryAvailableStyles: string[];
  showGoogleFonts: boolean;
  setShowGoogleFonts: (show: boolean) => void;
  previewExists: boolean;
  textSelectionButtonMode: 'select' | 'reset';
  handleSelectOrResetClick: () => void;
  activeFlow: 'generator' | 'structuredText' | 'frameScan';
  
  // Preview functionality for secondary font
  previewSecondaryFontFamily: string | null;
  isSecondaryPreviewMode: boolean;
  startSecondaryFontPreview: (font: string) => void;
  stopSecondaryFontPreview: () => void;
  commitSecondaryPreviewFont: (font: string) => void;
  getEffectiveSecondaryFontFamily: () => string;
  
  // Weight preview functionality for secondary weight
  previewSecondaryWeight: string | null;
  isSecondaryWeightPreviewMode: boolean;
  startSecondaryWeightPreview: (weight: string) => void;
  stopSecondaryWeightPreview: () => void;
  commitSecondaryPreviewWeight: (weight: string) => void;
  getEffectiveSecondaryWeight: () => string;
}

export function SecondaryFontControlSection({
  isOpen,
  onToggleOpen,
  IconComponent,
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
  availableFonts,
  secondaryAvailableStyles,
  emit,
  showGoogleFonts,
  setShowGoogleFonts,
  previewExists,
  textSelectionButtonMode,
  handleSelectOrResetClick,
  activeFlow,
  // Preview functionality
  previewSecondaryFontFamily,
  isSecondaryPreviewMode,
  startSecondaryFontPreview,
  stopSecondaryFontPreview,
  commitSecondaryPreviewFont,
  getEffectiveSecondaryFontFamily,
  // Weight preview functionality
  previewSecondaryWeight,
  isSecondaryWeightPreviewMode,
  startSecondaryWeightPreview,
  stopSecondaryWeightPreview,
  commitSecondaryPreviewWeight,
  getEffectiveSecondaryWeight,
}: SecondaryFontControlSectionProps) {

  // --- Internal State Management ---
  const [fontSearchText, setFontSearchText] = useState("");
  const [isFontListOpen, setIsFontListOpen] = useState(false);
  const [isFontStyleListOpen, setIsFontStyleListOpen] = useState(false);

  const fontSearchInputRef = useRef<HTMLInputElement>(null);
  const fontDropdownContainerRef = useRef<HTMLDivElement>(null);
  const dropdownItemsContainerRef = useRef<HTMLDivElement>(null);
  const fontStyleDropdownContainerRef = useRef<HTMLDivElement>(null);

  // Always show real fonts in dropdown (never show "--None--" as an option)
  const filteredFonts = useMemo(() => {
    if (!fontSearchText) {
      return availableFonts;
    }
    const lowerSearchText = fontSearchText.toLowerCase();
    return availableFonts.filter((font: string) => 
      font.toLowerCase().includes(lowerSearchText)
    );
  }, [fontSearchText, availableFonts]);

  const currentDisplayFont = secondaryFontEnabled ? getEffectiveSecondaryFontFamily() : '--None--';
  
  // --- End Internal State ---

  // UseEffect to Focus Search Input
  useEffect(() => {
    if (isFontListOpen && fontSearchInputRef.current) {
      setTimeout(() => fontSearchInputRef.current?.focus(), 0);
    }
  }, [isFontListOpen]);

  // UseEffect to Handle Outside Click for Font Family Dropdown
  useEffect(() => {
    if (!isFontListOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (fontDropdownContainerRef.current && !fontDropdownContainerRef.current.contains(event.target as Node)) {
        setIsFontListOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isFontListOpen]);

  // UseEffect to Scroll Selected Font Into View
  useEffect(() => {
    if (isFontListOpen && dropdownItemsContainerRef.current) {
      setTimeout(() => {
        const container = dropdownItemsContainerRef.current;
        if (!container) return;
        
        if (fontSearchText) {
          // When searching, scroll to the first filtered result (alphabetically first)
          const firstItem = container.querySelector('.dropdown-item:first-child') as HTMLElement | null;
          if (firstItem) {
            firstItem.scrollIntoView({
              block: 'nearest',
              inline: 'nearest'
            });
          }
        } else {
          // When not searching, scroll to the currently selected font
          const selectedItem = container.querySelector('.dropdown-item.selected') as HTMLElement | null;
          if (selectedItem) {
            selectedItem.scrollIntoView({
              block: 'nearest',
              inline: 'nearest'
            });
          } else {
            container.scrollTop = 0;
          }
        }
      }, 50);
    }
  }, [isFontListOpen, currentDisplayFont, fontSearchText]);

  // UseEffect to Handle Outside Click for Font Style List
  useEffect(() => {
    if (!isFontStyleListOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (fontStyleDropdownContainerRef.current && !fontStyleDropdownContainerRef.current.contains(event.target as Node)) {
        setIsFontStyleListOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isFontStyleListOpen]);

  // Stop font preview when dropdown actually closes (not when preview state changes)
  const previousFontListOpen = useRef(isFontListOpen);
  useEffect(() => {
    const wasOpen = previousFontListOpen.current;
    const isNowClosed = !isFontListOpen;
    
    // Only stop preview if dropdown went from open to closed
    if (wasOpen && isNowClosed && isSecondaryPreviewMode) {
      console.log(`[SecondaryFontControlSection] Dropdown closed, stopping preview`);
      stopSecondaryFontPreview();
    }
    
    previousFontListOpen.current = isFontListOpen;
  }, [isFontListOpen, isSecondaryPreviewMode, stopSecondaryFontPreview]);

  // Stop weight preview when dropdown closes  
  const previousFontStyleListOpen = useRef(isFontStyleListOpen);
  useEffect(() => {
    const wasOpen = previousFontStyleListOpen.current;
    const isNowClosed = !isFontStyleListOpen;
    
    // Only stop preview if dropdown went from open to closed
    if (wasOpen && isNowClosed && isSecondaryWeightPreviewMode) {
      console.log(`[SecondaryFontControlSection] Weight dropdown closed, stopping weight preview`);
      stopSecondaryWeightPreview();
    }
    
    previousFontStyleListOpen.current = isFontStyleListOpen;
  }, [isFontStyleListOpen, isSecondaryWeightPreviewMode, stopSecondaryWeightPreview]);

  const handleFontSelection = (font: string) => {
    if (font === '--None--') {
      setSecondaryFontEnabled(false);
    } else {
      setSecondaryFontEnabled(true);
      setSecondaryFontFamily(font);
      
      // If user manually selects a different secondary font, automatically unlink BOTH font and weight
      // Different fonts have different available weights, so weight linking would break
      if (secondaryFontLinked) {
        setSecondaryFontLinked(false);
      }
      if (secondaryWeightLinked) {
        setSecondaryWeightLinked(false);
      }
      
      // Always request styles for the newly selected font
      emit("GET_STYLES_FOR_FAMILY", font);
    }
    setFontSearchText("");
    setIsFontListOpen(false);
  };
  // <<< END MOVED >>>

  return (
    <div className={`section font-section secondary-font-section ${isOpen ? 'section-open' : ''}`}>
      <div className="section-header" onClick={onToggleOpen}>
        <div className="section-header-titles-container">
          <IconComponent name="navigate-forward-24" size={24} className={`section-header-chevron ${isOpen ? 'open' : ''}`} />
          <span className="section-title">Secondary</span>
        </div>
        {/* Secondary Font Family Dropdown */}
        <div className="header-section-dropdown-container"> 
          <div
            ref={fontDropdownContainerRef}
            className="custom-dropdown-container font-family-dropdown font-family-dropdown-in-header secondary-font-dropdown"
          >
            <button
              className="input dropdown-trigger-button"
              onClick={(e) => {
                e.stopPropagation();
                // Only allow opening dropdown if not linked or reset mode
                if (!secondaryFontLinked && textSelectionButtonMode !== 'reset') {
                  setIsFontListOpen(!isFontListOpen);
                  if (!isFontListOpen) {
                    setFontSearchText("");
                  }
                }
              }}
              disabled={textSelectionButtonMode === 'reset' || secondaryFontLinked}
            >
              <span className={`dropdown-trigger-label ${textSelectionButtonMode === 'reset' || secondaryFontLinked ? 'is-disabled' : ''}`}>
                {currentDisplayFont}
                {isSecondaryPreviewMode && <span style={{opacity: 0.6}}> (preview)</span>}
              </span>
            </button>
            {isFontListOpen && (
              <div
                className="dropdown-list dropdown-list--opens-down font-family-dropdown-list"
                onMouseDown={(e) => e.preventDefault()}
                onMouseLeave={() => {
                  // Stop preview when leaving the entire dropdown
                  if (isSecondaryPreviewMode) {
                    console.log(`[SecondaryFontControlSection] PREVIEW LEAVE DROPDOWN`);
                    stopSecondaryFontPreview();
                  }
                }}
              >
                <div className="search-input-wrapper">
                  <IconComponent name="search-small-24" size={24} className="search-icon" />
                  <input
                    ref={fontSearchInputRef}
                    type="text"
                    className="input font-search-input-inside"
                    value={fontSearchText}
                    onInput={(e: TargetedEvent<HTMLInputElement, Event>) => setFontSearchText(e.currentTarget.value)}
                    onClick={(e) => e.stopPropagation()}
                    onDblClick={(e) => e.currentTarget.select()}
                    placeholder="Search fonts..."
                  />
                </div>
                {/* Google Fonts Toggle */}
                <div 
                  className="google-fonts-toggle-row"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  <label className="toggle-item">
                    <input
                      type="checkbox"
                      className="toggle-checkbox-input"
                      checked={showGoogleFonts}
                      onChange={(e: TargetedEvent<HTMLInputElement, Event>) => {
                        setShowGoogleFonts(e.currentTarget.checked);
                      }}
                    />
                    <span className="toggle-text">Show Google Fonts</span>
                  </label>
                </div>
                <div className="search-divider"></div>
                <div
                  ref={dropdownItemsContainerRef}
                  className="dropdown-items-container"
                >
                  {filteredFonts.length > 0 ? (
                    filteredFonts.map((font: string) => (
                      <button
                        key={font}
                        className={`dropdown-item ${font === currentDisplayFont ? 'selected' : ''}`}
                        onMouseEnter={() => {
                          // Start preview on hover (debounced)
                          if (font !== currentDisplayFont) {
                            console.log(`[SecondaryFontControlSection] PREVIEW HOVER: ${font}`);
                            startSecondaryFontPreview(font);
                          }
                        }}
                        onMouseDown={() => {
                          console.log(`[SecondaryFontControlSection] COMMIT FONT: ${font}`);
                          // Commit the font selection
                          commitSecondaryPreviewFont(font);
                          setFontSearchText("");
                          setIsFontListOpen(false);
                        }}
                      >
                        <span className="dropdown-item-text-content">{font}</span>
                      </button>
                    ))
                  ) : (
                    <div className="dropdown-item no-results">No matching fonts</div>
                  )}
                </div>
              </div>
            )}
          </div>
          <button 
            className="button-secondary-new icon-button-size"
            onClick={(e) => {
              e.stopPropagation();
              toggleSecondaryFontLinked();
            }}
            title={secondaryFontLinked ? "Unlink secondary font" : "Link secondary font to primary"}
          >
            <IconComponent 
              name={secondaryFontLinked ? "link-connected-24" : "link-broken-24"} 
              size={24} 
              className="section-header-icon" 
            />
          </button>
        </div>
      </div>
      {isOpen && (
        <div className="section-content font-section-content">
          {/* Font Style Dropdown remains in content, now with an empty label for spacing */}
          <div className="control-row font-selection-control-row">
            <label className="control-label"></label>
            <div className="font-style-dropdown-with-icon">
              <div
                ref={fontStyleDropdownContainerRef}
                className="custom-dropdown-container font-style-dropdown font-style-dropdown-in-header secondary-weight-dropdown"
              >
                <button
                  className="input dropdown-trigger-button"
                  onClick={() => setIsFontStyleListOpen(!isFontStyleListOpen)}
                  disabled={secondaryAvailableStyles.length <= 1 || textSelectionButtonMode === 'reset' || !secondaryFontEnabled || secondaryWeightLinked}
                >
                  <span className={`dropdown-trigger-label ${secondaryAvailableStyles.length <= 1 || textSelectionButtonMode === 'reset' || !secondaryFontEnabled || secondaryWeightLinked ? 'is-disabled' : ''}`}>
                    {secondaryFontEnabled ? getEffectiveSecondaryWeight() : '--None--'}
                  </span>
                </button>
              {isFontStyleListOpen && secondaryFontEnabled && (
                <div
                  className="dropdown-list dropdown-list--opens-down font-style-dropdown-list"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseLeave={() => {
                    // Stop preview when leaving the entire dropdown
                    if (isSecondaryWeightPreviewMode) {
                      console.log(`[SecondaryFontControlSection] WEIGHT PREVIEW LEAVE DROPDOWN`);
                      stopSecondaryWeightPreview();
                    }
                  }}
                >
                  <div className="dropdown-items-container font-style-items-container"> {/* Corrected class to className */}
                    {secondaryAvailableStyles.map((style: string) => (
                      <button
                        key={style}
                        className={`dropdown-item ${style === getEffectiveSecondaryWeight() ? 'selected' : ''}`}
                        onMouseEnter={() => {
                          // Start preview on hover (debounced)
                          if (style !== getEffectiveSecondaryWeight()) {
                            console.log(`[SecondaryFontControlSection] WEIGHT PREVIEW HOVER: ${style}`);
                            startSecondaryWeightPreview(style);
                          }
                        }}
                        onMouseDown={() => {
                          console.log(`[SecondaryFontControlSection] COMMIT WEIGHT: ${style}`);
                          // Commit the weight selection
                          commitSecondaryPreviewWeight(style);
                          setIsFontStyleListOpen(false);
                        }}
                      >
                        <span className="dropdown-item-text-content">{style}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              </div>
              <button 
                className="button-secondary-new icon-button-size"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleSecondaryWeightLinked();
                }}
                title={secondaryWeightLinked ? "Unlink secondary weight" : "Link secondary weight to primary"}
              >
                <IconComponent 
                  name={secondaryWeightLinked ? "link-connected-24" : "link-broken-24"} 
                  size={24} 
                  className="section-header-icon" 
                />
              </button>
            </div>
          </div>
          {/* TEMPORARILY HIDDEN
          {/* --- NEW: Separated Label Row --- */}
          {/*
          <div className="control-row font-selection-control-row">
            <label className="control-label"></label> {/* Spacer */}
            {/*
            <div className="custom-dropdown-container font-style-dropdown">
              <div className="control-label-wrapper">
                <span className="control-label-xsmall">Adjust variable fonts & OpenType features in Figma Side Panel.</span>
              </div>
            </div>
          </div>
          */}
          {/* --- NEW: Restructured Button Row --- */}
          {/*
          <div className="control-row font-selection-control-row">
            <label className="control-label"></label> {/* Spacer */}
            {/*
            <div className="custom-dropdown-container font-style-dropdown">
              <button
                className="button-secondary-new full-width-button"
                onClick={handleSelectOrResetClick}
                disabled={!previewExists || !secondaryFontEnabled}
              >
                {textSelectionButtonMode === 'select' ? 'Select all headlines' : 'Reset Selection'}
              </button>
            </div>
          </div>
          */}
        </div>
      )}
    </div>
  );
} 