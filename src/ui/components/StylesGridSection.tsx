import { h, Fragment } from "preact";
import { TargetedEvent } from 'preact/compat';
import { useState, useRef, useEffect, useMemo } from "preact/hooks"; // Not needed if all state managed by parent
import { TypographyStyle, TypographySystem } from "../../core/types"; // Corrected path
import { getConventionName } from "../naming-conventions";
import { FontSourceDropdown, FontSourceDropdownContent } from "./FontSourceDropdown";
// Assuming Icon is exported from ui.tsx or a central export point.
// We'll need to adjust this import based on where Icon is actually available.
// For now, let's assume it will be passed as a prop: IconComponent
// import { Icon } from "../ui"; 

// Props definition
interface StylesGridSectionProps {
  fineTunedStyles: TypographySystem;
  isOpen: boolean;
  onToggleOpen: () => void;
  IconComponent: ({ name, className, size }: { name: string; className?: string; size?: number; }) => preact.JSX.Element; // Corrected JSX type
  roundingGridSize: number;
  setRoundingGridSize: (gridSize: number) => void;
  lineHeightUnit: 'percent' | 'px';
  setLineHeightUnit: (unit: 'percent' | 'px') => void;
  _scalePoints: { [key: string]: number };
  getDisplayUIName: (styleName: string) => string;
  handleFineTuneChange: (
    styleName: string,
    property: keyof TypographyStyle,
    value: string
  ) => void;
  handleGridKeyDown: (
    event: TargetedEvent<HTMLInputElement, KeyboardEvent>,
    styleName: string,
    property: keyof TypographyStyle
  ) => void;
  availableStyles: string[];
  openGridFontStyleDropdownKey: string | null;
  setOpenGridFontStyleDropdownKey: (key: string | null) => void;
  gridDropdownsRef: preact.RefObject<HTMLDivElement>;
  styleVisibility: { [key: string]: boolean };
  setStyleVisibility: (
    updater: (prev: { [key: string]: boolean }) => { [key: string]: boolean }
  ) => void;
  // --- ADDED for emitting updates ---
  emit: (name: string, ...args: any[]) => void;
  previewExists: boolean;
  selectedStyle: string;
  activeMode: 'desktop' | 'mobile';
  desktopScaleRatio: number;
  mobileScaleRatio: number;
  applyRoundingToSystem: (system: TypographySystem, gridSize: number) => TypographySystem;
  showSpecLabels: boolean;
  // --- END ADDED ---
  namingConvention: string;
  setNamingConvention: (convention: string) => void;
  namingConventionOptions: string[];
  // --- ADDED for hover ---
  onStyleHover: (styleName: string | null) => void;
  showGrid: boolean;
  // --- ADDED for font source functionality ---
  primaryFontFamily: string;
  primaryFontWeights: string[];
  secondaryFontFamily: string;
  secondaryFontWeights: string[];
  styleFontSources: { [key: string]: 'primary' | 'secondary' };
  onStyleFontSourceChange: (styleName: string, source: 'primary' | 'secondary') => void;
  onStyleWeightChange: (styleName: string, weight: string) => void;
  // --- END ADDED ---
  // --- ADDED for grid font preview functionality ---
  onStylePreview?: (styleKey: string, weight: string) => void;
  onStylePreviewStop?: (styleKey: string) => void;
  // --- END ADDED ---
  // --- ADDED for reset grid overrides functionality ---
  onResetGridOverrides: () => void;
  // --- ADDED: Manual edits tracking ---
  hasManualGridEdits: boolean;
  // --- END ADDED ---
}

export function StylesGridSection({
  fineTunedStyles,
  isOpen,
  onToggleOpen,
  IconComponent,
  roundingGridSize,
  setRoundingGridSize,
  lineHeightUnit,
  setLineHeightUnit,
  _scalePoints,
  getDisplayUIName,
  handleFineTuneChange,
  handleGridKeyDown,
  availableStyles,
  openGridFontStyleDropdownKey,
  setOpenGridFontStyleDropdownKey,
  gridDropdownsRef,
  styleVisibility,
  setStyleVisibility,
  // --- ADDED for emitting updates ---
  emit,
  previewExists,
  selectedStyle,
  activeMode,
  desktopScaleRatio,
  mobileScaleRatio,
  applyRoundingToSystem,
  showSpecLabels,
  // --- END ADDED ---
  namingConvention,
  setNamingConvention,
  namingConventionOptions,
  // --- ADDED for hover ---
  onStyleHover,
  showGrid,
  // --- ADDED for font source functionality ---
  primaryFontFamily,
  primaryFontWeights,
  secondaryFontFamily,
  secondaryFontWeights,
  styleFontSources,
  onStyleFontSourceChange,
  onStyleWeightChange,
  // --- END ADDED ---
  // --- ADDED for grid font preview functionality ---
  onStylePreview,
  onStylePreviewStop,
  // --- END ADDED ---
  // --- ADDED for reset grid overrides functionality ---
  onResetGridOverrides,
  // --- END ADDED ---
  // --- ADDED: Manual edits tracking ---
  hasManualGridEdits,
  // --- END ADDED ---
}: StylesGridSectionProps) {
  // --- NEW: State for dropdown position ---
  const [dropdownPosition, setDropdownPosition] = useState<{ top?: number; bottom?: number; left?: number; right?: number; width?: number; } | null>(null);
  const activeDropdownTriggerRef = useRef<HTMLButtonElement | null>(null);
  const dropdownListRef = useRef<HTMLDivElement>(null); // Ref for the dropdown list itself
  const isInitialMount = useRef(true); // Ref to track initial mount
  // --- END NEW ---

  // --- NEW: Drag-to-toggle state ---
  const [isDragMode, setIsDragMode] = useState(false);
  const [dragAction, setDragAction] = useState<'show' | 'hide' | null>(null);
  const [processedItems, setProcessedItems] = useState<Set<string>>(new Set());
  const [dragStartY, setDragStartY] = useState<number>(0);
  const [lastDragDirection, setLastDragDirection] = useState<'up' | 'down' | null>(null);
  // --- END NEW ---

  const [isNamingDropdownOpen, setIsNamingDropdownOpen] = useState(false);
  const [namingDropdownOpensUp, setNamingDropdownOpensUp] = useState(false);
  const namingDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (namingDropdownRef.current && !namingDropdownRef.current.contains(event.target as Node)) {
        setIsNamingDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isNamingDropdownOpen]);

  // --- NEW: Document mouse up listener for drag mode ---
  useEffect(() => {
    function handleDocumentMouseUp() {
      if (isDragMode) {
        setIsDragMode(false);
        setDragAction(null);
        setProcessedItems(new Set());
        setDragStartY(0);
        setLastDragDirection(null);
        console.log('[StylesGrid] Drag mode ended');
      }
    }
    
    document.addEventListener("mouseup", handleDocumentMouseUp);
    return () => {
      document.removeEventListener("mouseup", handleDocumentMouseUp);
    };
  }, [isDragMode]);
  // --- END NEW ---

  // --- REVISED: Effect to handle outside clicks for the grid dropdowns ---
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      // If dropdown isn't open, do nothing
      if (!openGridFontStyleDropdownKey) return;

      // Check if the click is outside the dropdown list AND outside the trigger button
      if (
        dropdownListRef.current &&
        !dropdownListRef.current.contains(event.target as Node) &&
        activeDropdownTriggerRef.current &&
        !activeDropdownTriggerRef.current.contains(event.target as Node)
      ) {
        setOpenGridFontStyleDropdownKey(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [openGridFontStyleDropdownKey, setOpenGridFontStyleDropdownKey]); // Dependencies updated
  // --- END REVISED ---

  // --- NEW: Effect to sync visibility changes with the preview ---
  useEffect(() => {
    // Don't emit on the initial render
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    if (previewExists) {
      const systemToUpdate = roundingGridSize > 0 ? applyRoundingToSystem(fineTunedStyles, roundingGridSize) : fineTunedStyles;
      emit("UPDATE_PREVIEW", {
        typeSystem: systemToUpdate,
        selectedStyle,
        showSpecLabels: showSpecLabels,
        styleVisibility: styleVisibility, // Use the guaranteed updated state
        availableStyles,
        activeMode,
        activeScaleRatio: activeMode === 'desktop' ? desktopScaleRatio : mobileScaleRatio,
        namingConvention,
        showGrid,
        roundingGridSize,
        lineHeightUnit, // FIXED: Include line height unit
        // CRITICAL: Include font parameters for decorative elements
        baseFontFamily: primaryFontFamily,
        secondaryFontFamily: secondaryFontFamily,
        secondaryFontStyle: undefined, // StylesGridSection doesn't have access to effective weights
      });
    }
  }, [styleVisibility]); // This effect now runs whenever styleVisibility changes
  // --- END NEW ---

  // --- NEW: Effect to sync naming convention changes with the preview ---
  useEffect(() => {
    // Don't emit on the initial render
    if (isInitialMount.current) {
      return;
    }

    if (previewExists) {
      const systemToUpdate = roundingGridSize > 0 ? applyRoundingToSystem(fineTunedStyles, roundingGridSize) : fineTunedStyles;
      console.log(`[StylesGridSection] 🏷️ Naming convention changed to: ${namingConvention}, emitting UPDATE_PREVIEW`);
      emit("UPDATE_PREVIEW", {
        typeSystem: systemToUpdate,
        selectedStyle,
        showSpecLabels: showSpecLabels,
        styleVisibility: styleVisibility,
        availableStyles,
        activeMode,
        activeScaleRatio: activeMode === 'desktop' ? desktopScaleRatio : mobileScaleRatio,
        namingConvention, // This is the key parameter that triggers renaming
        showGrid,
        roundingGridSize,
        lineHeightUnit,
        // CRITICAL: Include font parameters for decorative elements
        baseFontFamily: primaryFontFamily,
        secondaryFontFamily: secondaryFontFamily,
        secondaryFontStyle: undefined, // StylesGridSection doesn't have access to effective weights
      });
    }
  }, [namingConvention]); // Trigger when naming convention changes
  // --- END NEW ---

  // --- NEW: Drag-to-toggle handlers ---
  const handleVisibilityMouseDown = (event: TargetedEvent<HTMLButtonElement, MouseEvent>, styleKey: string) => {
    event.preventDefault();
    
    setIsDragMode(true);
    setDragStartY(event.clientY);
    setProcessedItems(new Set([styleKey]));
    setDragAction(null); // Action will be determined by drag direction
    setLastDragDirection(null);
    
    console.log(`[StylesGrid] Drag mode started at Y: ${event.clientY} for ${styleKey}`);
  };

  const handleRowMouseEnter = (styleKey: string, event?: TargetedEvent<HTMLDivElement, MouseEvent>) => {
    if (isDragMode) {
      // Determine direction and action based on current mouse Y position
      const currentY = event?.clientY || 0;
      const deltaY = currentY - dragStartY;
      const threshold = 5; // Minimum pixels to determine direction
      
      if (Math.abs(deltaY) > threshold) {
        const currentDirection = deltaY > 0 ? 'down' : 'up';
        const currentAction = currentDirection === 'down' ? 'hide' : 'show';
        
        // If direction changed, clear processed items and start fresh
        if (lastDragDirection && lastDragDirection !== currentDirection) {
          console.log(`[StylesGrid] Direction changed from ${lastDragDirection} to ${currentDirection}, clearing processed items`);
          setProcessedItems(new Set());
          setLastDragDirection(currentDirection);
          setDragAction(currentAction);
        } else if (!lastDragDirection) {
          // First time determining direction
          setLastDragDirection(currentDirection);
          setDragAction(currentAction);
        }
        
        // Apply action if we haven't processed this item yet with current direction
        if (!processedItems.has(styleKey)) {
          const shouldShow = currentAction === 'show';
          
          setStyleVisibility(prev => ({
            ...prev,
            [styleKey]: shouldShow,
          }));
          
          setProcessedItems(prev => new Set([...Array.from(prev), styleKey]));
          console.log(`[StylesGrid] Drag applied: ${currentAction} (${currentDirection}) to ${styleKey}`);
        }
      }
    }
  };

  const handleVisibilityClick = (event: TargetedEvent<HTMLButtonElement, MouseEvent>, styleKey: string, currentVisibility: boolean, valueToShow: string) => {
    // Only handle click if not in drag mode (for normal clicking)
    if (!isDragMode) {
      const newVisibility = !currentVisibility;
      setStyleVisibility(prev => ({
        ...prev,
        [styleKey]: newVisibility,
      }));
      
      // If activating a row with a placeholder name, clear the custom name
      if (newVisibility && valueToShow === '--') {
        handleFineTuneChange(styleKey, "customName", "");
      }
    }
  };
  // --- END NEW ---

  // --- REVISED: Logic to calculate and set dropdown position ---
  const handleDropdownToggle = (event: TargetedEvent<HTMLButtonElement, MouseEvent>, key: string) => {
    if (openGridFontStyleDropdownKey === key) {
      setOpenGridFontStyleDropdownKey(null); // Close if already open
      setDropdownPosition(null);
    } else {
      const button = event.currentTarget;
      activeDropdownTriggerRef.current = button; // Store the button ref
      const buttonRect = button.getBoundingClientRect();
      const gridRect = gridDropdownsRef.current?.getBoundingClientRect();
      
      // Use 50% height-based positioning for predictable behavior
      const pluginMidpoint = window.innerHeight / 2;
      const triggerY = buttonRect.top;
      const opensUpward = triggerY > pluginMidpoint; // Above 50% = open up, below 50% = open down

      const position: { top?: number; bottom?: number; left?: number; right?: number; } = {};

      if (opensUpward) {
        position.bottom = window.innerHeight - buttonRect.top;
      } else {
        position.top = buttonRect.bottom;
      }

      // Align dropdown to the right of the entire grid row
      if (gridRect) {
        position.right = window.innerWidth - gridRect.right;
      }
      
      setDropdownPosition(position);
      setOpenGridFontStyleDropdownKey(key); // Open the new one
    }
  };
  // --- END REVISED ---

  const roundToStep = (value: number, step: number) => {
    const inv = 1.0 / step;
    return Math.round(value * inv) / inv;
  };

  // --- NEW: Logic to detect manual grid overrides ---
  const hasManualOverrides = useMemo(() => {
    const overrides: string[] = [];
    
    // Define default font source mapping for comparison
    const defaultStyleFontSources: { [key: string]: 'primary' | 'secondary' } = {
      display: 'secondary',
      h1: 'secondary', 
      h2: 'secondary',
      h3: 'secondary',
      h4: 'secondary',
      h5: 'secondary',
      h6: 'secondary',
      textLarge: 'primary',
      textMain: 'primary',
      textSmall: 'primary',
      micro: 'primary',
    };
    
    const result = Object.keys(fineTunedStyles).some(key => {
      const style = fineTunedStyles[key];
      if (!style) return false;
      
      // Check for textCase overrides (anything other than Original)
      if (style.textCase && style.textCase !== 'Original') {
        overrides.push(`${key}:textCase=${style.textCase}`);
        return true;
      }
      
      // Check for custom names
      if (style.customName) {
        overrides.push(`${key}:customName=${style.customName}`);
        return true;
      }
      
      // Check for font source mapping changes from default
      const currentSource = styleFontSources[key];
      const defaultSource = defaultStyleFontSources[key];
      if (currentSource && defaultSource && currentSource !== defaultSource) {
        overrides.push(`${key}:fontSource=${currentSource}(default:${defaultSource})`);
        return true;
      }
      
      // Check for manual size/lineHeight/letterSpacing edits
      // Use the global manual edits flag from the main UI state
      if (hasManualGridEdits) {
        overrides.push(`manual-grid-edits:true`);
        return true;
      }
      
      return false;
    });
    
    console.log(`[StylesGridSection] 🔍 Manual overrides detected:`, overrides);
    console.log(`[StylesGridSection] 🔘 Reset button should show:`, result);
    
    return result;
  }, [fineTunedStyles, styleFontSources, hasManualGridEdits]);
  // --- END NEW ---

  return (
    <div className={`section fine-tune-section ${isOpen ? 'section-open' : ''}`}>
      <div className="section-header" onClick={onToggleOpen}>
        <div className="section-header-titles-container">
          <IconComponent name="navigate-forward-24" size={24} className={`section-header-chevron ${isOpen ? 'open' : ''}`} />
          <span className="section-title">Styles</span>
          {/* NEW: Reset Button - only show when manual overrides exist */}
          {hasManualOverrides && (
            <button
              className="button-secondary-new"
              onClick={(e) => {
                e.stopPropagation(); // Prevent section toggle
                onResetGridOverrides();
              }}
              title="Reset all grid overrides to calculated values"
            >
              Reset All
            </button>
          )}
        </div>
        {/* NEW: Naming Dropdown in Styles Header */}
        <div className="header-section-dropdown-container" ref={namingDropdownRef}>
          <div className="custom-dropdown-container">
            <button
              className="input dropdown-trigger-button"
              onClick={(e) => {
                e.stopPropagation();
                
                if (!isNamingDropdownOpen) {
                  // Calculate 50% height positioning for naming dropdown
                  const buttonRect = e.currentTarget.getBoundingClientRect();
                  const pluginMidpoint = window.innerHeight / 2;
                  const triggerY = buttonRect.top;
                  const shouldOpenUp = triggerY > pluginMidpoint;
                  setNamingDropdownOpensUp(shouldOpenUp);
                }
                
                setIsNamingDropdownOpen(!isNamingDropdownOpen);
              }}
            >
              <span className="dropdown-trigger-label">
                {namingConvention}
              </span>
            </button>
            {isNamingDropdownOpen && (
              <div
                className={`dropdown-list ${namingDropdownOpensUp ? 'dropdown-list--opens-up' : 'dropdown-list--opens-down'}`}
                onMouseDown={(e) => e.preventDefault()}
              >
                <div className="dropdown-items-container">
                  {namingConventionOptions.map(option => (
                    <button
                      key={option}
                      className={`dropdown-item ${namingConvention === option ? 'selected' : ''}`}
                      onMouseDown={() => {
                        setNamingConvention(option);
                        setIsNamingDropdownOpen(false);
                      }}
                    >
                      <span className="dropdown-item-text-content">{option}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {isOpen && (
        <div className="section-content" style={{ paddingBottom: 'var(--sizing-default-spacers-spacer-2)' }}>
          <div className={`styles-grid ${isDragMode ? 'styles-grid--dragging' : ''}`} ref={gridDropdownsRef}>
            <div className="grid-header-row">
              <div className="grid-header text-xs">Style</div>
              <div className="grid-header text-xs">Size <span className="grid-header-unit">px</span></div>
              <div className="grid-header text-xs">Line <span className="grid-header-unit">{lineHeightUnit === 'px' ? 'px' : '%'}</span></div>
              <div className="grid-header text-xs">Letter <span className="grid-header-unit">%</span></div>
              <div className="grid-header text-xs">Font</div>
              <div className="grid-header text-xs">Case</div>
              <div className="grid-header text-xs"></div>
            </div>

            {(() => {
              const sortedStyles = Object.keys(fineTunedStyles)
                .sort(
                  (a, b) => {
                    // Visual display order: All headings grouped together, then all text styles
                    const VISUAL_DISPLAY_ORDER: { [key: string]: number } = {
                      display: 10,
                      h1: 9,
                      h2: 8,
                      h3: 7,
                      h4: 6,
                      h5: 5,
                      h6: 4,         // Keep H6 with other headings
                      textLarge: 3,  // Text styles grouped together
                      textMain: 2,
                      textSmall: 1,
                      micro: 0
                    };
                    
                    const visualOrderA = VISUAL_DISPLAY_ORDER[a as string] ?? 0;
                    const visualOrderB = VISUAL_DISPLAY_ORDER[b as string] ?? 0;
                    return visualOrderB - visualOrderA; // Largest first
                  }
                );
              
              const totalRows = sortedStyles.length;
              
              return sortedStyles.map((styleNameString, rowIndex) => { // Renamed to avoid confusion, this is already a string
                const style = fineTunedStyles[styleNameString];
                if (!style) return null;

                let sizeVal = style.size ?? 0;
                let lhVal = (style.lineHeight ?? 0) * 100;
                let lsVal = style.letterSpacing ?? 0;

                if (roundingGridSize > 0) {
                  // Keep original calculated font size (DO NOT round)
                  // sizeVal stays as original calculated value
                  
                  // Round line height to baseline grid only
                  const lhInPixels = sizeVal * (style.lineHeight ?? 1.2);
                  const roundedLhPixels = Math.round(lhInPixels / roundingGridSize) * roundingGridSize;
                  lhVal = (roundedLhPixels / sizeVal) * 100;
                  // Preserve letterSpacing (no baseline rounding)
                }

                const displaySize = sizeVal.toFixed(0);

                let displayLineHeight = "";

                if (lineHeightUnit === 'px') {
                  const preciseMultiplier = style.lineHeight ?? 0;
                  const currentSize = style.size ?? 0;
                  let precisePixelValue = preciseMultiplier * currentSize;

                  if (roundingGridSize > 0) {
                    displayLineHeight = (Math.round(precisePixelValue / roundingGridSize) * roundingGridSize).toFixed(0);
                  } else {
                    displayLineHeight = precisePixelValue.toFixed(0);
                  }
                } else {
                  let percentageValue = (style.lineHeight ?? 0) * 100;
                  if (roundingGridSize > 0) {
                    // For percentage mode, convert to pixels, round, then back to percentage
                    const pixelLineHeight = (percentageValue / 100) * (style.size ?? 16);
                    const roundedPixelLineHeight = Math.round(pixelLineHeight / roundingGridSize) * roundingGridSize;
                    const roundedPercentage = (roundedPixelLineHeight / (style.size ?? 16)) * 100;
                    displayLineHeight = roundedPercentage.toFixed(0);
                  } else {
                    displayLineHeight = percentageValue.toFixed(0);
                  }
                }

                // Normalize LS to 0.25 steps and trim decimals (0 if whole, 1 if half, 2 if quarter)
                const lsRounded = roundToStep(lsVal, 0.25);
                const quarterSteps = Math.round(lsRounded / 0.25);
                const displayLetterSpacing = (
                  quarterSteps % 4 === 0 ? lsRounded.toFixed(0) :
                  quarterSteps % 2 === 0 ? lsRounded.toFixed(1) :
                  lsRounded.toFixed(2)
                );

                const isVisible = styleVisibility[styleNameString] !== false;

                const conventionName = getConventionName(styleNameString, namingConvention);
                let valueToShow: string;
                if (style.customName) {
                  valueToShow = style.customName;
                } else if (isVisible) {
                  valueToShow = conventionName || getDisplayUIName(styleNameString);
                } else {
                  valueToShow = '--';
                }

                return (
                  <div 
                    className={`grid-style-row ${!isVisible ? 'grid-style-row--inactive' : ''} ${isDragMode ? 'grid-style-row--dragging' : ''}`} 
                    key={styleNameString}
                    onMouseEnter={(e) => {
                      onStyleHover(styleNameString);
                      handleRowMouseEnter(styleNameString, e);
                    }}
                    onMouseLeave={() => onStyleHover(null)}
                  >
                    <div className="grid-cell">
                      <input
                        type="text"
                        className="input grid-input grid-input-name"
                        value={valueToShow}
                        tabIndex={rowIndex + 1}
                        onInput={(e: TargetedEvent<HTMLInputElement, Event>) => {
                            const newValue = e.currentTarget.value;
                            if (!isVisible && newValue !== '--') {
                              setStyleVisibility(prev => ({
                                ...prev,
                                [styleNameString]: true
                              }));
                            }
                            handleFineTuneChange(
                              styleNameString,
                              "customName",
                              newValue === '--' ? '' : newValue,
                            );
                          }
                        }
                      />
                    </div>
                    <div className="grid-cell">
                      <div className="input-container-fixed">
                        <input
                          type="number"
                          title=""
                          className="input number-input grid-input grid-input-number"
                          value={displaySize}
                          step="1"
                          min="1"
                          tabIndex={totalRows + rowIndex + 1}
                          onChange={(e: TargetedEvent<HTMLInputElement, Event>) => handleFineTuneChange(styleNameString, "size", e.currentTarget.value)}
                          onKeyDown={(e: TargetedEvent<HTMLInputElement, KeyboardEvent>) => handleGridKeyDown(e, styleNameString, 'size')}
                          onWheel={(e: TargetedEvent<HTMLInputElement, WheelEvent>) => {
                            // Only prevent wheel scrolling if the input is focused (actively being edited)
                            if (e.currentTarget === document.activeElement) {
                              e.preventDefault();
                            }
                          }}
                        />
                      </div>
                    </div>
                    <div className="grid-cell">
                      <div className="input-container-fixed">
                        <input
                          type="number"
                          title=""
                          className="input number-input"
                          value={displayLineHeight}
                          step="1"
                          min="1"
                          tabIndex={(2 * totalRows) + rowIndex + 1}
                          onChange={(e: TargetedEvent<HTMLInputElement, Event>) => handleFineTuneChange(styleNameString, "lineHeight", e.currentTarget.value)}
                          onKeyDown={(e: TargetedEvent<HTMLInputElement, KeyboardEvent>) => handleGridKeyDown(e, styleNameString, 'lineHeight')}
                          onWheel={(e: TargetedEvent<HTMLInputElement, WheelEvent>) => {
                            // Only prevent wheel scrolling if the input is focused (actively being edited)
                            if (e.currentTarget === document.activeElement) {
                              e.preventDefault();
                            }
                          }}
                        />
                      </div>
                    </div>
                    <div className="grid-cell">
                      <div className="input-container-fixed">
                        <input
                          type="number"
                          title=""
                          className="input number-input"
                          value={displayLetterSpacing}
                          step="0.25"
                          tabIndex={(3 * totalRows) + rowIndex + 1}
                          onChange={(e: TargetedEvent<HTMLInputElement, Event>) => handleFineTuneChange(styleNameString, "letterSpacing", e.currentTarget.value)}
                          onKeyDown={(e: TargetedEvent<HTMLInputElement, KeyboardEvent>) => handleGridKeyDown(e, styleNameString, 'letterSpacing')}
                          onWheel={(e: TargetedEvent<HTMLInputElement, WheelEvent>) => {
                            // Only prevent wheel scrolling if the input is focused (actively being edited)
                            if (e.currentTarget === document.activeElement) {
                              e.preventDefault();
                            }
                          }}
                        />
                      </div>
                    </div>
                    <div className="grid-cell grid-cell-font-style">
                      <FontSourceDropdown
                        currentFontSource={styleFontSources[styleNameString] || 'primary'}
                        currentWeight={style.fontStyle || "Regular"}
                        primaryFontWeights={primaryFontWeights}
                        secondaryFontWeights={secondaryFontWeights}
                        onFontSourceChange={(source) => onStyleFontSourceChange(styleNameString, source)}
                        onWeightChange={(weight) => onStyleWeightChange(styleNameString, weight)}
                        disabled={false}
                        IconComponent={IconComponent}
                        styleKey={styleNameString}
                        onDropdownToggle={handleDropdownToggle}
                        isOpen={openGridFontStyleDropdownKey === styleNameString}
                      />
                    </div>
                    <div className="grid-cell grid-cell-text-case">
                      <button
                        className="input dropdown-trigger-button grid-text-case-trigger-button"
                        data-key={`${styleNameString}-case`}
                        onClick={(e) => handleDropdownToggle(e, `${styleNameString}-case`)}
                      >
                        <span className="dropdown-trigger-label">
                          {style.textCase === 'Uppercase' ? 'AG' :
                           style.textCase === 'Lowercase' ? 'ag' :
                           style.textCase === 'Title Case' ? 'Ag' :
                           '—'}
                        </span>
                      </button>
                    </div>
                    <div className="grid-cell grid-cell-visibility">
                      <button
                        className={`icon-button grid-visibility-button ${isDragMode ? 'grid-visibility-button--dragging' : ''}`}
                        onMouseDown={(e) => handleVisibilityMouseDown(e, styleNameString)}
                        onClick={(e) => handleVisibilityClick(e, styleNameString, isVisible, valueToShow)}
                        aria-label={isVisible ? "Hide style" : "Show style"}
                        style={{
                          cursor: isDragMode ? 'grabbing' : 'pointer'
                        }}
                      >
                        <IconComponent
                          name={isVisible ? "visible-16" : "hidden-16"}
                          size={16}
                          className="grid-visibility-icon"
                        />
                      </button>
                    </div>
                  </div>
                );
              });
            })()}
          </div>

        </div>
      )}

      {/* --- MOVED: Render dropdowns here, outside the grid's stacking context --- */}
      {openGridFontStyleDropdownKey && dropdownPosition && (
        <div
          ref={dropdownListRef} // Attach ref here
          className="dropdown-list dropdown-list--opens-down grid-font-style-dropdown-list"
          style={{
            position: 'fixed', // Use fixed positioning
            top: dropdownPosition.top !== undefined ? `${dropdownPosition.top}px` : 'auto',
            bottom: dropdownPosition.bottom !== undefined ? `${dropdownPosition.bottom}px` : 'auto',
            left: 'auto', // Let right alignment control position
            right: dropdownPosition.right !== undefined ? `${dropdownPosition.right}px` : 'auto',
            // Width is now controlled by CSS
          }}
          onMouseDown={(e) => e.preventDefault()}
          onMouseLeave={() => {
            // Stop preview when leaving the entire dropdown
            if (onStylePreviewStop && !openGridFontStyleDropdownKey.includes('-case')) {
              console.log(`[StylesGridSection] PREVIEW LEAVE DROPDOWN`);
              onStylePreviewStop(openGridFontStyleDropdownKey);
            }
          }}
        >
          {/* Show different content based on dropdown type */}
          {openGridFontStyleDropdownKey.includes('-case') ? (
            <div className="dropdown-items-container">
              {/* Text Case Options */}
              {[
                { value: 'Original', label: '—' },
                { value: 'Uppercase', label: 'AG' },
                { value: 'Lowercase', label: 'ag' },
                { value: 'Title Case', label: 'Ag' }
              ].map((caseOption) => {
                const styleName = openGridFontStyleDropdownKey.replace('-case', '');
                const style = fineTunedStyles[styleName];
                return (
                  <button
                    key={caseOption.value}
                    className={`dropdown-item ${(style.textCase || 'Original') === caseOption.value ? 'selected' : ''}`}
                    onMouseDown={() => {
                      handleFineTuneChange(styleName, "textCase", caseOption.value);
                      setOpenGridFontStyleDropdownKey(null);
                    }}
                  >
                    {caseOption.label}
                  </button>
                );
              })}
            </div>
          ) : (
            /* Font Source Dropdown Content */
            <FontSourceDropdownContent
              currentFontSource={styleFontSources[openGridFontStyleDropdownKey] || 'primary'}
              currentWeight={fineTunedStyles[openGridFontStyleDropdownKey]?.fontStyle || "Regular"}
              primaryFontWeights={primaryFontWeights}
              secondaryFontWeights={secondaryFontWeights}
              onFontSourceChange={(source) => {
                onStyleFontSourceChange(openGridFontStyleDropdownKey, source);
              }}
              onWeightChange={(weight) => {
                onStyleWeightChange(openGridFontStyleDropdownKey, weight);
                setOpenGridFontStyleDropdownKey(null); // Close dropdown after selection
              }}
              // Pass style-specific preview functions for font preview on canvas
              startWeightPreview={onStylePreview ? (weight: string) => onStylePreview(openGridFontStyleDropdownKey, weight) : undefined}
              stopWeightPreview={onStylePreviewStop ? () => onStylePreviewStop(openGridFontStyleDropdownKey) : undefined}
              getEffectiveWeight={() => fineTunedStyles[openGridFontStyleDropdownKey]?.fontStyle || "Regular"}
            />
          )}
        </div>
      )}
    </div>
  );
} 