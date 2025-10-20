import { h, ComponentType } from "preact";
import { useState, useRef, useEffect } from "preact/hooks";

interface IconProps { name: string; size: number; className?: string; }
interface RangeSliderProps {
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

const scaleRatios: { [key: string]: number } = {
  "1.000 Linear": 1.000,
  "1.067 Minor Second": 1.067,
  "1.125 Major Second": 1.125,
  "1.200 Minor Third": 1.200,
  "1.250 Major Third": 1.250,
  "1.333 Perfect Fourth": 1.333,
  "1.414 Augmented Fourth": 1.414,
  "1.500 Perfect Fifth": 1.500,
  "1.618 Golden Ratio": 1.618,
};

export interface SpacingDistributionMaxSectionProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  desktopBaseSize: number;
  desktopRatio: number;
  setDesktopRatio: (value: number) => void;
  spacingValues: number[]; // Array of 8 values for spacing 1-8
  onSpacingValuesChange: (values: number[]) => void;
  sectionSpacingValues: number[]; // Array of 4 values for section spacing (small, main, large, page-top)
  onSectionSpacingValuesChange: (values: number[]) => void;
  IconComponent: ComponentType<IconProps>;
  RangeSliderComponent: ComponentType<RangeSliderProps>;
}

export function SpacingDistributionMaxSection({
  isOpen,
  onToggleOpen,
  desktopBaseSize,
  desktopRatio,
  setDesktopRatio,
  spacingValues,
  onSpacingValuesChange,
  sectionSpacingValues,
  onSectionSpacingValuesChange,
  IconComponent,
  RangeSliderComponent,
}: SpacingDistributionMaxSectionProps) {
  const [isRatioDropdownOpen, setIsRatioDropdownOpen] = useState(false);
  const ratioDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isRatioDropdownOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (ratioDropdownRef.current && !ratioDropdownRef.current.contains(event.target as Node)) {
        setIsRatioDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isRatioDropdownOpen]);

  const currentRatioName = Object.keys(scaleRatios).find(key => scaleRatios[key] === desktopRatio) || "Custom";

  // Calculate dot values for the distribution (showing the 8 spacing values)
  const dotValues = spacingValues;

  return (
    <div className={`section spacing-distribution-section ${isOpen ? 'section-open' : ''}`}>
      <div className="section-header" onClick={onToggleOpen}>
        <div className="section-header-titles-container">
          <IconComponent 
            name="navigate-forward-24" 
            size={24} 
            className={`section-header-chevron ${isOpen ? 'open' : ''}`} 
          />
          <span className="section-title">Max Spacing</span>
        </div>
        <div className="header-section-dropdown-container" ref={ratioDropdownRef}>
          <div className="custom-dropdown-container">
            <button
              className="input dropdown-trigger-button"
              onClick={(e) => {
                e.stopPropagation();
                setIsRatioDropdownOpen(!isRatioDropdownOpen);
              }}
              aria-label="Select spacing curve"
            >
              <span className="dropdown-trigger-label">
                {currentRatioName}
              </span>
            </button>
            {isRatioDropdownOpen && (
              <div
                className="dropdown-list dropdown-list--opens-down"
                onMouseDown={(e) => e.preventDefault()}
              >
                <div className="dropdown-items-container">
                  {Object.entries(scaleRatios).map(([name, value]) => (
                    <button
                      key={name}
                      className={`dropdown-item ${value === desktopRatio ? 'selected' : ''}`}
                      onMouseDown={() => {
                        setDesktopRatio(value);
                        setIsRatioDropdownOpen(false);
                      }}
                    >
                      <span className="dropdown-item-text-content">{name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {isOpen && (
        <div className="control-row-range-slider">
          <RangeSliderComponent
            min={2}
            max={400}
            step={1}
            values={[spacingValues[0], spacingValues[7]]}
            onChange={(newValues: [number, number]) => {
              const newSpacingValues = [...spacingValues];
              const minVal = newValues[0];
              const maxVal = newValues[1];
              
              if (desktopRatio === 1.0) {
                // Linear distribution: evenly spaced values
                for (let i = 0; i < 8; i++) {
                  newSpacingValues[i] = Math.round(minVal + (maxVal - minVal) * (i / 7));
                }
              } else {
                // Generate ideal ratio-based curve
                const idealCurve = Array.from({ length: 8 }, (_, i) => Math.pow(desktopRatio, i));
                const idealMin = idealCurve[0];
                const idealMax = idealCurve[7];
                
                // Fit/normalize the curve to the new endpoints
                for (let i = 0; i < 8; i++) {
                  const normalizedValue = (idealCurve[i] - idealMin) / (idealMax - idealMin);
                  newSpacingValues[i] = Math.round(minVal + normalizedValue * (maxVal - minVal));
                }
              }
              
              onSpacingValuesChange(newSpacingValues);
            }}
            leftLabel="1"
            rightLabel="8"
            dotValues={spacingValues}
            valueSuffix="px"
            displayDecimals={0}
            allowSameValues={false}
          />

          {/* Section Spacing Slider (4 values: small, main, large, page-top) */}
          <RangeSliderComponent
            min={2}
            max={400}
            step={1}
            values={[sectionSpacingValues[0], sectionSpacingValues[3]]}
            onChange={(newValues: [number, number]) => {
              const newSectionSpacingValues = [...sectionSpacingValues];
              const minVal = newValues[0];
              const maxVal = newValues[1];
              
              if (desktopRatio === 1.0) {
                // Linear distribution: evenly spaced values
                for (let i = 0; i < 4; i++) {
                  newSectionSpacingValues[i] = Math.round(minVal + (maxVal - minVal) * (i / 3));
                }
              } else {
                // Generate ideal ratio-based curve
                const idealCurve = Array.from({ length: 4 }, (_, i) => Math.pow(desktopRatio, i));
                const idealMin = idealCurve[0];
                const idealMax = idealCurve[3];
                
                // Fit/normalize the curve to the new endpoints
                for (let i = 0; i < 4; i++) {
                  const normalizedValue = (idealCurve[i] - idealMin) / (idealMax - idealMin);
                  newSectionSpacingValues[i] = Math.round(minVal + normalizedValue * (maxVal - minVal));
                }
              }
              
              onSectionSpacingValuesChange(newSectionSpacingValues);
            }}
            leftLabel="small"
            rightLabel="page-top"
            dotValues={sectionSpacingValues}
            valueSuffix="px"
            displayDecimals={0}
            allowSameValues={false}
          />
        </div>
      )}
    </div>
  );
}

