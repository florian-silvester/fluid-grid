import { h, Fragment, ComponentType } from "preact";
import { useState, useRef, useEffect } from "preact/hooks";

// Assuming IconProps and RangeSliderProps are defined elsewhere and will be imported
// or defined in a shared types file later. For now, basic placeholders:
interface IconProps { name: string; size: number; className?: string; }
interface RangeSliderProps { // Simplified, ensure this matches your actual RangeSliderProps
  min: number;
  max: number;
  step: number;
  values: [number, number];
  onChange: (newValues: [number, number]) => void;
  leftLabel: string;
  rightLabel: string;
  dotValues?: number[];
  valueSuffix?: string;
  displayDecimals?: number;
  allowSameValues?: boolean;
}

export interface LetterSpacingControlSectionProps {
  activeMode: 'desktop' | 'mobile';
  desktopLetterSpacing: number;
  setDesktopLetterSpacing: (value: number) => void;
  desktopMaxLetterSpacing: number;
  setDesktopMaxLetterSpacing: (value: number) => void;
  mobileLetterSpacing: number;
  setMobileLetterSpacing: (value: number) => void;
  mobileMaxLetterSpacing: number;
  setMobileMaxLetterSpacing: (value: number) => void;
  letterSpacingCurve: 'inverse-smooth' | 'linear';
  setLetterSpacingCurve: (value: 'inverse-smooth' | 'linear') => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  letterSpacingDotValues: number[];
  IconComponent: ComponentType<IconProps>;
  RangeSliderComponent: ComponentType<RangeSliderProps>;
  getSliderAnchorLabels: (type: 'headline' | 'text') => { min: string; max: string };
  handleSliderAnchorAdjustment: (sliderType: 'headlineLineHeight' | 'textLineHeight' | 'letterSpacing', newValues: [number, number]) => void;
}

export function LetterSpacingControlSection({
  activeMode,
  desktopLetterSpacing,
  setDesktopLetterSpacing,
  desktopMaxLetterSpacing,
  setDesktopMaxLetterSpacing,
  mobileLetterSpacing,
  setMobileLetterSpacing,
  mobileMaxLetterSpacing,
  setMobileMaxLetterSpacing,
  letterSpacingCurve,
  setLetterSpacingCurve,
  isOpen,
  onToggleOpen,
  letterSpacingDotValues,
  IconComponent,
  RangeSliderComponent,
  getSliderAnchorLabels,
  handleSliderAnchorAdjustment,
}: LetterSpacingControlSectionProps) {
  const [isLetterSpacingCurveOpen, setIsLetterSpacingCurveOpen] = useState(false);
  const letterSpacingCurveRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isLetterSpacingCurveOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (letterSpacingCurveRef.current && !letterSpacingCurveRef.current.contains(event.target as Node)) {
        setIsLetterSpacingCurveOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isLetterSpacingCurveOpen]);

  const currentLetterSpacing = activeMode === 'desktop' ? desktopLetterSpacing : mobileLetterSpacing;
  const setCurrentLetterSpacing = activeMode === 'desktop' ? setDesktopLetterSpacing : setMobileLetterSpacing;
  const currentMaxLetterSpacing = activeMode === 'desktop' ? desktopMaxLetterSpacing : mobileMaxLetterSpacing;
  const setCurrentMaxLetterSpacing = activeMode === 'desktop' ? setDesktopMaxLetterSpacing : setMobileMaxLetterSpacing;

  const rangeSliderValues: [number, number] = activeMode === 'desktop'
    ? [desktopMaxLetterSpacing, desktopLetterSpacing] // Note: Max is first value for this slider in original code
    : [mobileMaxLetterSpacing, mobileLetterSpacing];

  const handleRangeSliderChange = (newValues: [number, number]) => {
    console.log('[LetterSpacingControlSection] handleRangeSliderChange called with:', newValues, 'for mode:', activeMode); // Diagnostic log
    // Use the new dynamic anchor adjustment system
    handleSliderAnchorAdjustment('letterSpacing', newValues);
  };

  // Get dynamic anchor labels - for letter spacing we need the extreme values across all styles
  const headlineLabels = getSliderAnchorLabels('headline');
  const textLabels = getSliderAnchorLabels('text');
  
  // Use the largest style for left (max letter spacing) and smallest for right (min letter spacing)
  const leftLabel = headlineLabels.max || 'H0'; // Fallback to H0 if no headline available
  const rightLabel = textLabels.min || 'Text Tiny'; // Fallback to Text Tiny if no text available

  return (
    <div className={`section letter-spacing-section ${isOpen ? 'section-open' : ''}`}>
      <div className="section-header" onClick={onToggleOpen}>
        <div className="section-header-titles-container">
          <IconComponent name="navigate-forward-24" size={24} className={`section-header-chevron ${isOpen ? 'open' : ''}`} />
          <span className="section-title">Letter spacing</span>
        </div>
        <div
          ref={letterSpacingCurveRef}
          className="custom-dropdown-container header-section-dropdown-container"
        >
          <button
            className="input dropdown-trigger-button"
            onClick={(e) => {
              e.stopPropagation();
              setIsLetterSpacingCurveOpen(!isLetterSpacingCurveOpen);
            }}
          >
            <span className={`dropdown-trigger-label ${letterSpacingCurve === 'inverse-smooth' ? 'curve-label-adaptive' : ''}`}>
              {letterSpacingCurve === 'inverse-smooth' ? 'Adaptive' : 'Linear'}
            </span>
          </button>
          {isLetterSpacingCurveOpen && (
            <div
              className="dropdown-list preset-ratio-dropdown-list" // Re-use general list style
              onMouseDown={(e) => e.preventDefault()}
            >
              <div className="dropdown-items-container preset-ratio-items-container">
                {[
                  { value: 'inverse-smooth', label: 'Adaptive' },
                  { value: 'linear', label: 'Linear' }
                ].map(option => (
                  <button
                    key={option.value}
                    className={`dropdown-item ${letterSpacingCurve === option.value ? 'selected' : ''}`}
                    onMouseDown={() => {
                      setLetterSpacingCurve(option.value as 'inverse-smooth' | 'linear');
                      setIsLetterSpacingCurveOpen(false);
                    }}
                  >
                    <span className="dropdown-item-text-content">{option.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      {isOpen && (
        <div className="control-row-range-slider letter-spacing-slider-container">
          <RangeSliderComponent
            min={-10}
            max={10}
            step={0.25}
            values={rangeSliderValues} 
            onChange={handleRangeSliderChange}
            leftLabel={leftLabel}
            rightLabel={rightLabel}
            displayDecimals={2}
            dotValues={letterSpacingDotValues}
            allowSameValues={true}
          />
        </div>
      )}
    </div>
  );
} 