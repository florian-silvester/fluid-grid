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
  valueSuffix?: string; // Optional, as it was commented out in the original RangeSlider call
  displayDecimals?: number;
  allowSameValues?: boolean;
}

export interface LineHeightControlSectionProps {
  activeMode: 'desktop' | 'mobile';
  desktopHeadlineMinLineHeight: number;
  setDesktopHeadlineMinLineHeight: (value: number) => void;
  desktopHeadlineMaxLineHeight: number;
  setDesktopHeadlineMaxLineHeight: (value: number) => void;
  desktopTextMinLineHeight: number;
  setDesktopTextMinLineHeight: (value: number) => void;
  desktopTextMaxLineHeight: number;
  setDesktopTextMaxLineHeight: (value: number) => void;
  mobileHeadlineMinLineHeight: number;
  setMobileHeadlineMinLineHeight: (value: number) => void;
  mobileHeadlineMaxLineHeight: number;
  setMobileHeadlineMaxLineHeight: (value: number) => void;
  mobileTextMinLineHeight: number;
  setMobileTextMinLineHeight: (value: number) => void;
  mobileTextMaxLineHeight: number;
  setMobileTextMaxLineHeight: (value: number) => void;
  lineHeightCurve: 'inverse-smooth' | 'linear';
  setLineHeightCurve: (value: 'inverse-smooth' | 'linear') => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  headlineDotValues: number[];
  textLineHeightDotValues: number[];
  IconComponent: ComponentType<IconProps>;
  RangeSliderComponent: ComponentType<RangeSliderProps>;
  getSliderAnchorLabels: (type: 'headline' | 'text') => { min: string; max: string };
  handleSliderAnchorAdjustment: (sliderType: 'headlineLineHeight' | 'textLineHeight' | 'letterSpacing', newValues: [number, number]) => void;
  roundingGridSize: number; // Add baseline grid size for constraining slider steps
}

export function LineHeightControlSection({
  activeMode,
  desktopHeadlineMinLineHeight,
  setDesktopHeadlineMinLineHeight,
  desktopHeadlineMaxLineHeight,
  setDesktopHeadlineMaxLineHeight,
  desktopTextMinLineHeight,
  setDesktopTextMinLineHeight,
  desktopTextMaxLineHeight,
  setDesktopTextMaxLineHeight,
  mobileHeadlineMinLineHeight,
  setMobileHeadlineMinLineHeight,
  mobileHeadlineMaxLineHeight,
  setMobileHeadlineMaxLineHeight,
  mobileTextMinLineHeight,
  setMobileTextMinLineHeight,
  mobileTextMaxLineHeight,
  setMobileTextMaxLineHeight,
  lineHeightCurve,
  setLineHeightCurve,
  isOpen,
  onToggleOpen,
  headlineDotValues,
  textLineHeightDotValues,
  IconComponent,
  RangeSliderComponent,
  getSliderAnchorLabels,
  handleSliderAnchorAdjustment,
  roundingGridSize,
}: LineHeightControlSectionProps) {
  const [isLineHeightCurveDropdownOpen, setIsLineHeightCurveDropdownOpen] = useState(false);
  const lineHeightCurveDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isLineHeightCurveDropdownOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (lineHeightCurveDropdownRef.current && !lineHeightCurveDropdownRef.current.contains(event.target as Node)) {
        setIsLineHeightCurveDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isLineHeightCurveDropdownOpen]);

  const headlineValues: [number, number] = activeMode === 'desktop'
    ? [desktopHeadlineMinLineHeight, desktopHeadlineMaxLineHeight]
    : [mobileHeadlineMinLineHeight, mobileHeadlineMaxLineHeight];

  const textValues: [number, number] = activeMode === 'desktop'
    ? [desktopTextMinLineHeight, desktopTextMaxLineHeight]
    : [mobileTextMinLineHeight, mobileTextMaxLineHeight];

  const handleHeadlineChange = (newValues: [number, number]) => {
    // Use the new dynamic anchor adjustment system
    handleSliderAnchorAdjustment('headlineLineHeight', newValues);
  };

  const handleTextChange = (newValues: [number, number]) => {
    // Use the new dynamic anchor adjustment system
    handleSliderAnchorAdjustment('textLineHeight', newValues);
  };

  // Get dynamic anchor labels based on current naming convention
  const headlineLabels = getSliderAnchorLabels('headline');
  const textLabels = getSliderAnchorLabels('text');

  // Calculate slider step size based on baseline grid setting
  // When baseline grid is enabled, use larger steps to ensure grid-aligned results
  const sliderStep = roundingGridSize > 0 ? 2 : 1; // 2% steps when grid enabled, 1% when disabled

  return (
    <div className={`section line-height-section ${isOpen ? 'section-open' : ''}`}>
      <div className="section-header" onClick={onToggleOpen}>
        <div className="section-header-titles-container">
          <IconComponent name="navigate-forward-24" size={24} className={`section-header-chevron ${isOpen ? 'open' : ''}`} />
          <span className="section-title">Line height</span>
        </div>
        <div
          ref={lineHeightCurveDropdownRef} 
          className="custom-dropdown-container header-section-dropdown-container"
        >
          <button
            className="input dropdown-trigger-button"
            onClick={(e) => {
              e.stopPropagation();
              setIsLineHeightCurveDropdownOpen(!isLineHeightCurveDropdownOpen);
            }}
          >
            <span className={`dropdown-trigger-label ${lineHeightCurve === 'inverse-smooth' ? 'curve-label-adaptive' : ''}`}>
              {lineHeightCurve === 'inverse-smooth' ? 'Adaptive' : 'Linear'}
            </span>
          </button>
          {isLineHeightCurveDropdownOpen && (
            <div
              className="dropdown-list dropdown-list--opens-down"
              onMouseDown={(e) => e.preventDefault()}
            >
              <div className="dropdown-items-container preset-ratio-items-container">
                {[
                  { value: 'inverse-smooth', label: 'Adaptive' },
                  { value: 'linear', label: 'Linear' }
                ].map(option => (
                  <button
                    key={option.value}
                    className={`dropdown-item ${lineHeightCurve === option.value ? 'selected' : ''}`}
                    onMouseDown={() => {
                      setLineHeightCurve(option.value as 'inverse-smooth' | 'linear');
                      setIsLineHeightCurveDropdownOpen(false);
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
        <Fragment>
          <div className="control-row-range-slider">
            <RangeSliderComponent
              min={80}
              max={200}
              step={sliderStep}
              values={headlineValues}
              onChange={handleHeadlineChange}
              leftLabel={headlineLabels.max}
              rightLabel={headlineLabels.min}
              dotValues={headlineDotValues}
              displayDecimals={0}
              allowSameValues={true}
            />
          </div>
          <div className="control-row-range-slider">
            <RangeSliderComponent
              min={80}
              max={200}
              step={sliderStep}
              values={textValues}
              onChange={handleTextChange}
              leftLabel={textLabels.max}
              rightLabel={textLabels.min}
              dotValues={textLineHeightDotValues}
              displayDecimals={0}
              allowSameValues={true}
            />
          </div>
        </Fragment>
      )}
    </div>
  );
} 