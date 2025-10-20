import { h, Fragment, ComponentType } from "preact";
import { useState, useRef, useEffect } from "preact/hooks";
import { TargetedEvent } from 'preact/compat';
import { useClickOutside } from '../hooks/useClickOutside';

// Assuming IconProps and CustomSingleSliderProps are defined elsewhere and will be imported
// or defined in a shared types file later. For now, basic placeholders:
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

// presetRatios is used here directly as it's constant-like. If it were dynamic, it should be a prop.
const presetRatios: { [key: string]: number } = {
  "Minor Second": 1.067,
  "Major Second": 1.125,
  "Minor Third": 1.200,
  "Major Third": 1.250,
  "Perfect Fourth": 1.333,
  "Augmented Fourth": 1.414,
  "Perfect Fifth": 1.500,
  "Golden Ratio": 1.618,
};

export interface ScaleRatioControlSectionProps {
  activeMode: 'desktop' | 'mobile';
  desktopScaleRatio: number;
  setDesktopScaleRatio: (value: number) => void;
  mobileScaleRatio: number;
  setMobileScaleRatio: (value: number) => void;
  isOpen: boolean; 
  onToggleOpen: () => void; 
  ratioSliderDotValues: number[];
  getScaleRatioDisplayText: () => string; // This function is specific to scale ratio display logic
  IconComponent: ComponentType<IconProps>;
  CustomSingleSliderComponent: ComponentType<CustomSingleSliderProps>;
}

export function ScaleRatioControlSection({
  activeMode,
  desktopScaleRatio,
  setDesktopScaleRatio,
  mobileScaleRatio,
  setMobileScaleRatio,
  isOpen,
  onToggleOpen,
  ratioSliderDotValues,
  getScaleRatioDisplayText,
  IconComponent,
  CustomSingleSliderComponent,
}: ScaleRatioControlSectionProps) {
  const [isScaleRatioPresetListOpen, setIsScaleRatioPresetListOpen] = useState(false);
  const scaleRatioInputContainerRef = useRef<HTMLDivElement>(null);
  const [isScaleRatioSliderDragging, setIsScaleRatioSliderDragging] = useState(false);

  useClickOutside(scaleRatioInputContainerRef, () => {
    if (isScaleRatioPresetListOpen) {
      setIsScaleRatioPresetListOpen(false);
    }
  }, isScaleRatioPresetListOpen);

  const currentScaleRatio = activeMode === 'desktop' ? desktopScaleRatio : mobileScaleRatio;
  const setCurrentScaleRatio = activeMode === 'desktop' ? setDesktopScaleRatio : setMobileScaleRatio;

  return (
    <div className={`section scale-ratio-section ${isOpen ? 'section-open' : ''}`}>
      <div className="section-header" onClick={onToggleOpen}>
        <div className="section-header-titles-container">
          <IconComponent name="navigate-forward-24" size={24} className={`section-header-chevron ${isOpen ? 'open' : ''}`} />
          <span className="section-title">Scale ratio</span>
        </div>
        <div
          ref={scaleRatioInputContainerRef}
          className="custom-dropdown-container header-section-dropdown-container"
        >
          <button
            className="input dropdown-trigger-button"
            onClick={(e) => {
              e.stopPropagation();
              setIsScaleRatioPresetListOpen(!isScaleRatioPresetListOpen);
            }}
            aria-label="Select preset scale ratio"
          >
            <span className="dropdown-trigger-label">{getScaleRatioDisplayText()}</span>
          </button>
          {isScaleRatioPresetListOpen && (
            <div
              className="dropdown-list dropdown-list--opens-down"
              onMouseDown={(e) => e.preventDefault()}
            >
              <div className="dropdown-items-container">
                {Object.entries(presetRatios).map(([name, value]) => (
                  <button
                    key={name}
                    className={`dropdown-item ${currentScaleRatio === value ? 'selected' : ''}`}
                    onMouseDown={() => {
                      setCurrentScaleRatio(value);
                      setIsScaleRatioPresetListOpen(false);
                    }}
                  >
                    <span className="dropdown-item-text-content">{`${value.toFixed(3)} ${name}`}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      {isOpen && (
        <div className="section-content column">
          <div className="control-row custom-single-slider-input-row">
            <div className={`input-container-fixed ${isScaleRatioSliderDragging ? 'input-faded-out' : ''}`} style={{ width: "72px" }}>
              <input
                type="number"
                id={activeMode === 'desktop' ? "desktopScaleRatioNumInput" : "mobileScaleRatioNumInput"}
                className="input number-input"
                value={currentScaleRatio.toFixed(3)}
                min={presetRatios["Minor Second"]}
                max={presetRatios["Golden Ratio"]}
                step={0.001}
                onChange={(e: TargetedEvent<HTMLInputElement, Event>) => {
                  let val = parseFloat(e.currentTarget.value);
                  if (isNaN(val)) val = currentScaleRatio;
                  val = Math.max(presetRatios["Minor Second"], Math.min(val, presetRatios["Golden Ratio"]));
                  setCurrentScaleRatio(val);
                }}
                onMouseDown={(e) => e.stopPropagation()}
              />
            </div>
            <div className="custom-single-slider-tooltip-spacer"></div>
          </div>

          <div className="control-row control-row-no-gap">
            <div className="static-label-input-look align-left">Ratio</div>
            <div className="slider-container">
              <CustomSingleSliderComponent
                label="Ratio"
                min={presetRatios["Minor Second"]}
                max={presetRatios["Golden Ratio"]}
                value={currentScaleRatio}
                step={0.001}
                onChange={(newValue: number) => {
                  setCurrentScaleRatio(newValue);
                }}
                displayDecimals={3}
                dotValues={ratioSliderDotValues}
                onDragStateChange={setIsScaleRatioSliderDragging}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
} 