import { h } from "preact";
import { TargetedEvent } from 'preact/compat';
import { useState, useMemo, useRef, useEffect } from "preact/hooks"; 

// Assuming Icon is exported from ui.tsx or a central export point and passed as IconComponent
// import { Icon } from "../ui";

// Frame size presets from Figma
const FRAME_SIZES = [
  { name: 'MacBook Air', width: 1280, height: 832 },
  { name: 'MacBook Pro 14"', width: 1512, height: 982 },
  { name: 'MacBook Pro 16"', width: 1728, height: 1117 },
  { name: 'Desktop', width: 1440, height: 1024 },
  { name: 'Wireframes', width: 1440, height: 1024 },
  { name: 'TV', width: 1280, height: 720 },
  { name: 'Slide 16:9', width: 1920, height: 1080 },
  { name: 'Slide 4:3', width: 1024, height: 768 },
]; 

interface FontControlSectionProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  IconComponent: ({ name, className, size }: { name: string; className?: string; size?: number; }) => preact.JSX.Element;
  fontFamily: string;
  setFontFamily: (family: string) => void;
  selectedStyle: string;
  setSelectedStyle: (style: string) => void;
  emit: (eventName: string, payload?: any) => void; // For GET_STYLES_FOR_FAMILY
  availableFonts: string[]; // Now needs the full list
  availableStyles: string[];
  showGoogleFonts: boolean;
  setShowGoogleFonts: (show: boolean) => void;
  previewExists: boolean;
  textSelectionButtonMode: 'select' | 'reset';
  handleSelectOrResetClick: () => void;
  activeFlow: 'generator' | 'structuredText' | 'frameScan';
  
  // Preview functionality
  previewFontFamily: string | null;
  isPreviewMode: boolean;
  startFontPreview: (font: string) => void;
  stopFontPreview: () => void;
  commitPreviewFont: (font: string) => void;
  getEffectiveFontFamily: () => string;
  
  // Weight preview functionality
  previewWeight: string | null;
  isWeightPreviewMode: boolean;
  startWeightPreview: (weight: string) => void;
  stopWeightPreview: () => void;
  commitPreviewWeight: (weight: string) => void;
  getEffectiveWeight: () => string;
}

export function FontControlSection({
  isOpen,
  onToggleOpen,
  IconComponent,
  fontFamily,
  setFontFamily,
  availableStyles,
  availableFonts, // Receive full list
  selectedStyle,
  setSelectedStyle,
  emit,
  showGoogleFonts,
  setShowGoogleFonts,
  previewExists,
  textSelectionButtonMode,
  handleSelectOrResetClick,
  activeFlow,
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
}: FontControlSectionProps) {

  // --- Internal State Management ---
  const [isFontListOpen, setIsFontListOpen] = useState(false);
  const [isFontStyleListOpen, setIsFontStyleListOpen] = useState(false);

  const fontDropdownContainerRef = useRef<HTMLDivElement>(null);
  const dropdownItemsContainerRef = useRef<HTMLDivElement>(null);
  const fontStyleDropdownContainerRef = useRef<HTMLDivElement>(null);
  // --- End Internal State ---

  // <<< MOVED UseEffect to Handle Outside Click for Font Family Dropdown >>>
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
  // <<< END MOVED >>>

  // <<< MOVED UseEffect to Scroll Selected Frame Into View >>>
  useEffect(() => {
    if (isFontListOpen && dropdownItemsContainerRef.current) {
      setTimeout(() => {
        const container = dropdownItemsContainerRef.current;
        if (!container) return;
        
        // Scroll to the currently selected frame
        const selectedItem = container.querySelector('.dropdown-item.selected') as HTMLElement | null;
        if (selectedItem) {
          selectedItem.scrollIntoView({
            block: 'nearest',
            inline: 'nearest'
          });
        } else {
          container.scrollTop = 0;
        }
      }, 50);
    }
  }, [isFontListOpen, fontFamily]);
  // <<< END MOVED >>>

  // <<< MOVED UseEffect to Handle Outside Click for Font Style List >>>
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
  // <<< END MOVED >>>

  // Stop font preview when dropdown closes
  useEffect(() => {
    if (!isFontListOpen && isPreviewMode) {
      console.log(`[FontControlSection] Dropdown closed, stopping preview`);
      stopFontPreview();
    }
  }, [isFontListOpen, isPreviewMode, stopFontPreview]);

  // Stop weight preview when dropdown closes
  useEffect(() => {
    if (!isFontStyleListOpen && isWeightPreviewMode) {
      console.log(`[FontControlSection] Weight dropdown closed, stopping weight preview`);
      stopWeightPreview();
    }
  }, [isFontStyleListOpen, isWeightPreviewMode, stopWeightPreview]);

  return (
    <div className={`section font-section ${isOpen ? 'section-open' : ''}`}>
      <div className="section-header" onClick={onToggleOpen}>
        <div className="section-header-titles-container">
          <IconComponent name="navigate-forward-24" size={24} className={`section-header-chevron ${isOpen ? 'open' : ''}`} />
          <span className="section-title">Frame</span>
        </div>
        {/* Font Family Dropdown moved into the header from ui.tsx */}
        <div className="header-section-dropdown-container"> 
          <div
            ref={fontDropdownContainerRef}
            className="custom-dropdown-container font-family-dropdown font-family-dropdown-in-header"
          >
            <button
              className="input dropdown-trigger-button"
              onClick={(e) => {
                e.stopPropagation();
                setIsFontListOpen(!isFontListOpen);
              }}
              disabled={textSelectionButtonMode === 'reset'}
            >
              <span className={`dropdown-trigger-label ${textSelectionButtonMode === 'reset' ? 'is-disabled' : ''}`}>
                {getEffectiveFontFamily()}
              </span>
            </button>
            {isFontListOpen && (
              <div
                className="dropdown-list dropdown-list--opens-down font-family-dropdown-list"
                onMouseDown={(e) => e.preventDefault()}
              >
                <div
                  ref={dropdownItemsContainerRef}
                  className="dropdown-items-container"
                >
                  {FRAME_SIZES.map(frame => (
                    <button
                      key={frame.name}
                      className={`dropdown-item ${frame.name === getEffectiveFontFamily() ? 'selected' : ''}`}
                      onMouseDown={() => {
                        commitPreviewFont(frame.name);
                        setIsFontListOpen(false);
                      }}
                    >
                      <span className="dropdown-item-text-content">
                        {frame.name}
                      </span>
                      <span className="dropdown-item-secondary-text">
                        {frame.width}×{frame.height}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {isOpen && (
        <div className="section-content font-section-content">
          {/* Font Style Dropdown remains in content, now with an empty label for spacing */}
          <div className="control-row font-selection-control-row">
            <label className="control-label"></label> {/* MODIFIED LABEL to be empty */}
            <div
              ref={fontStyleDropdownContainerRef}
              className="custom-dropdown-container font-style-dropdown"
            >
              <button
                className="input dropdown-trigger-button font-style-trigger-button"
                onClick={() => setIsFontStyleListOpen(!isFontStyleListOpen)}
                disabled={availableStyles.length <= 1 || textSelectionButtonMode === 'reset'}
              >
                <span className={`dropdown-trigger-label ${availableStyles.length <= 1 || textSelectionButtonMode === 'reset' ? 'is-disabled' : ''}`}>
                  {getEffectiveWeight()}
                  {isWeightPreviewMode && <span style={{opacity: 0.6}}> (preview)</span>}
                </span>
              </button>
              {isFontStyleListOpen && (
                <div
                  className="dropdown-list dropdown-list--opens-down font-style-dropdown-list"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseLeave={() => {
                    // Stop preview when leaving the entire dropdown
                    if (isWeightPreviewMode) {
                      console.log(`[FontControlSection] WEIGHT PREVIEW LEAVE DROPDOWN`);
                      stopWeightPreview();
                    }
                  }}
                >
                  <div className="dropdown-items-container font-style-items-container"> {/* Corrected class to className */}
                    {availableStyles.map((style: string) => (
                      <button
                        key={style}
                        className={`dropdown-item ${style === getEffectiveWeight() ? 'selected' : ''}`}
                        onMouseEnter={() => {
                          // Start preview on hover (debounced)
                          if (style !== getEffectiveWeight()) {
                            console.log(`[FontControlSection] WEIGHT PREVIEW HOVER: ${style}`);
                            startWeightPreview(style);
                          }
                        }}
                        onMouseDown={() => {
                          console.log(`[FontControlSection] COMMIT WEIGHT: ${style}`);
                          // Commit the weight selection
                          commitPreviewWeight(style);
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
                disabled={!previewExists}
              >
                {textSelectionButtonMode === 'select' ? 'Select all text layers' : 'Reset Selection'}
              </button>
            </div>
          </div>
          */}
        </div>
      )}
    </div>
  );
} 