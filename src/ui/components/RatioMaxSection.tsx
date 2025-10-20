import { h, Fragment, ComponentType } from "preact";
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

const scaleRatios: { [key: string]: number } = {
  "1.067 Minor Second": 1.067,
  "1.125 Major Second": 1.125,
  "1.200 Minor Third": 1.200,
  "1.250 Major Third": 1.250,
  "1.333 Perfect Fourth": 1.333,
  "1.414 Augmented Fourth": 1.414,
  "1.500 Perfect Fifth": 1.500,
  "1.618 Golden Ratio": 1.618,
};

export interface RatioMaxSectionProps {
  desktopRatio: number;
  setDesktopRatio: (value: number) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  ratioSliderDotValues: number[];
  IconComponent: ComponentType<IconProps>;
  CustomSingleSliderComponent: ComponentType<CustomSingleSliderProps>;
}

export function RatioMaxSection({
  desktopRatio,
  setDesktopRatio,
  isOpen,
  onToggleOpen,
  ratioSliderDotValues,
  IconComponent,
  CustomSingleSliderComponent,
}: RatioMaxSectionProps) {
  const [isRatioDropdownOpen, setIsRatioDropdownOpen] = useState(false);
  const ratioDropdownRef = useRef<HTMLDivElement>(null);
  const [isRatioSliderDragging, setIsRatioSliderDragging] = useState(false);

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

  return (
    <div className={`section ratio-section ${isOpen ? 'section-open' : ''}`}>
      <div className="section-header" onClick={onToggleOpen}>
        <div className="section-header-titles-container">
          <IconComponent name="navigate-forward-24" size={24} className={`section-header-chevron ${isOpen ? 'open' : ''}`} />
          <span className="section-title">Ratio</span>
        </div>
        <div className="header-section-dropdown-container" ref={ratioDropdownRef}>
          <div className="custom-dropdown-container">
            <button
              className="input dropdown-trigger-button"
              onClick={(e) => {
                e.stopPropagation();
                setIsRatioDropdownOpen(!isRatioDropdownOpen);
              }}
              aria-label="Select ratio"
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
        <div className="section-content column">
          <div className="control-row custom-single-slider-input-row">
            <div className={`input-container-fixed ${isRatioSliderDragging ? 'input-faded-out' : ''}`} style={{ width: "72px" }}>
              <input
                type="number"
                className="input number-input"
                value={desktopRatio.toFixed(3)}
                min={1.0}
                max={2.0}
                step={0.001}
                onChange={(e: TargetedEvent<HTMLInputElement, Event>) => {
                  let val = parseFloat(e.currentTarget.value);
                  if (isNaN(val)) val = desktopRatio;
                  val = Math.max(1.0, Math.min(val, 2.0));
                  setDesktopRatio(val);
                }}
                onMouseDown={(e) => e.stopPropagation()}
              />
            </div>
            <div className="custom-single-slider-tooltip-spacer"></div>
          </div>

          <div className="control-row control-row-no-gap" style={{ overflow: 'visible' }}>
            <div className="static-label-input-look align-left">Max</div>
            <div className="slider-container">
              <CustomSingleSliderComponent
                label="Max"
                min={1.0}
                max={2.0}
                value={desktopRatio}
                step={0.001}
                onChange={setDesktopRatio}
                displayDecimals={3}
                dotValues={[1.125, 1.25, 1.333, 1.5, 1.618, 1.75]}
                onDragStateChange={setIsRatioSliderDragging}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

