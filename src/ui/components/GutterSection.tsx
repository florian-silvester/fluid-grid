import { h, ComponentType } from "preact";
import { useState, useRef, useEffect } from "preact/hooks";
import { TargetedEvent } from 'preact/compat';

interface IconProps { name: string; size: number; className?: string; }
interface CustomSingleSliderProps {
  label: string;
  min: number;
  max: number;
  value: number;
  step: number;
  onChange: (newValue: number) => void;
  displayDecimals: number;
  valueSuffix?: string;
  dotValues: number[];
  onDragStateChange: (dragging: boolean) => void;
}

export interface GutterSectionProps {
  selectedVariable: string; // "1", "2"..."8", or "Custom"
  setSelectedVariable: (value: string) => void;
  customMaxValue: number;
  setCustomMaxValue: (value: number) => void;
  customMinValue: number;
  setCustomMinValue: (value: number) => void;
  spacingVariables: number[]; // Array of 8 values for spacing 1-8 (max/desktop)
  minSpacingVariables: number[]; // Array of 8 values for spacing 1-8 (min/mobile)
  isOpen: boolean;
  onToggleOpen: () => void;
  IconComponent: ComponentType<IconProps>;
  CustomSingleSliderComponent: ComponentType<CustomSingleSliderProps>;
}

export function GutterSection({
  selectedVariable,
  setSelectedVariable,
  customMaxValue,
  setCustomMaxValue,
  customMinValue,
  setCustomMinValue,
  spacingVariables,
  minSpacingVariables,
  isOpen,
  onToggleOpen,
  IconComponent,
  CustomSingleSliderComponent,
}: GutterSectionProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [isMaxSliderDragging, setIsMaxSliderDragging] = useState(false);
  const [isMinSliderDragging, setIsMinSliderDragging] = useState(false);

  useEffect(() => {
    if (!isDropdownOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isDropdownOpen]);

  const variableOptions = ["1", "2", "3", "4", "5", "6", "7", "8", "Custom"];
  
  // Get display value for dropdown
  const getDisplayValue = () => {
    if (selectedVariable === "Custom") {
      return `${customMaxValue} / ${customMinValue} px`;
    } else {
      const index = parseInt(selectedVariable) - 1;
      return `${spacingVariables[index]} / ${minSpacingVariables[index]} px`;
    }
  };

  const isCustom = selectedVariable === "Custom";

  // Get current values based on selection
  const getCurrentMaxValue = () => {
    if (isCustom) return customMaxValue;
    const index = parseInt(selectedVariable) - 1;
    return spacingVariables[index];
  };

  const getCurrentMinValue = () => {
    if (isCustom) return customMinValue;
    const index = parseInt(selectedVariable) - 1;
    return minSpacingVariables[index];
  };

  return (
    <div className={`section gutter-section ${isOpen ? 'section-open' : ''}`}>
      <div className="section-header" onClick={onToggleOpen}>
        <div className="section-header-titles-container">
          <IconComponent name="navigate-forward-24" size={24} className={`section-header-chevron ${isOpen ? 'open' : ''}`} />
          <span className="section-title">Gutter</span>
        </div>
        <div className="header-section-dropdown-container" ref={dropdownRef}>
          <div className="custom-dropdown-container">
            <button
              className="input dropdown-trigger-button"
              onClick={(e) => {
                e.stopPropagation();
                setIsDropdownOpen(!isDropdownOpen);
              }}
              aria-label="Select gutter variable"
            >
              <span className="dropdown-trigger-label">
                {getDisplayValue()}
              </span>
            </button>
            {isDropdownOpen && (
              <div
                className="dropdown-list dropdown-list--opens-down"
                onMouseDown={(e) => e.preventDefault()}
              >
                <div className="dropdown-items-container">
                  {variableOptions.map(option => (
                    <button
                      key={option}
                      className={`dropdown-item ${selectedVariable === option ? 'selected' : ''}`}
                      onMouseDown={() => {
                        setSelectedVariable(option);
                        setIsDropdownOpen(false);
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
        <div className="section-content column">
          {/* Max (Desktop) Slider */}
          <div className="control-row custom-single-slider-input-row">
            <div className={`input-container-fixed ${isMaxSliderDragging ? 'input-faded-out' : ''}`} style={{ width: "72px" }}>
              <input
                type="number"
                className="input number-input"
                value={getCurrentMaxValue()}
                min={0}
                max={88}
                step={1}
                disabled={!isCustom}
                onChange={(e: TargetedEvent<HTMLInputElement, Event>) => {
                  if (!isCustom) return;
                  let val = parseInt(e.currentTarget.value, 10);
                  if (isNaN(val)) val = customMaxValue;
                  val = Math.max(0, Math.min(val, 88));
                  setCustomMaxValue(val);
                }}
                onMouseDown={(e) => e.stopPropagation()}
              />
              <span className="input-unit">px</span>
            </div>
            <div className="custom-single-slider-tooltip-spacer"></div>
          </div>

          <div className="control-row control-row-no-gap">
            <div className="static-label-input-look align-left">Max</div>
            <div className="slider-container">
              <CustomSingleSliderComponent
                label="Max"
                min={0}
                max={88}
                value={getCurrentMaxValue()}
                step={1}
                onChange={(val: number) => {
                  if (isCustom) setCustomMaxValue(val);
                }}
                displayDecimals={0}
                valueSuffix="px"
                dotValues={spacingVariables}
                onDragStateChange={(dragging: boolean) => {
                  if (isCustom) setIsMaxSliderDragging(dragging);
                }}
              />
            </div>
          </div>

          {/* Min (Mobile) Slider */}
          <div className="control-row custom-single-slider-input-row">
            <div className={`input-container-fixed ${isMinSliderDragging ? 'input-faded-out' : ''}`} style={{ width: "72px" }}>
              <input
                type="number"
                className="input number-input"
                value={getCurrentMinValue()}
                min={0}
                max={88}
                step={1}
                disabled={!isCustom}
                onChange={(e: TargetedEvent<HTMLInputElement, Event>) => {
                  if (!isCustom) return;
                  let val = parseInt(e.currentTarget.value, 10);
                  if (isNaN(val)) val = customMinValue;
                  val = Math.max(0, Math.min(val, 88));
                  setCustomMinValue(val);
                }}
                onMouseDown={(e) => e.stopPropagation()}
              />
              <span className="input-unit">px</span>
            </div>
            <div className="custom-single-slider-tooltip-spacer"></div>
          </div>

          <div className="control-row control-row-no-gap">
            <div className="static-label-input-look align-left">Min</div>
            <div className="slider-container">
              <CustomSingleSliderComponent
                label="Min"
                min={0}
                max={88}
                value={getCurrentMinValue()}
                step={1}
                onChange={(val: number) => {
                  if (isCustom) setCustomMinValue(val);
                }}
                displayDecimals={0}
                valueSuffix="px"
                dotValues={minSpacingVariables}
                onDragStateChange={(dragging: boolean) => {
                  if (isCustom) setIsMinSliderDragging(dragging);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

