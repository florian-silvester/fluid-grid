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

const baseSizePresetOptions = [12, 13, 14, 15, 16, 17, 18, 19, 20];

export interface BaseMaxSizeSectionProps {
  desktopBaseSize: number;
  setDesktopBaseSize: (value: number) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  textMainSliderDotValues: number[];
  IconComponent: ComponentType<IconProps>;
  CustomSingleSliderComponent: ComponentType<CustomSingleSliderProps>;
}

export function BaseMaxSizeSection({
  desktopBaseSize,
  setDesktopBaseSize,
  isOpen,
  onToggleOpen,
  textMainSliderDotValues,
  IconComponent,
  CustomSingleSliderComponent,
}: BaseMaxSizeSectionProps) {
  const [isBaseSizePresetOpen, setIsBaseSizePresetOpen] = useState(false);
  const baseSizePresetDropdownRef = useRef<HTMLDivElement>(null);
  const [isBaseSizeSliderDragging, setIsBaseSizeSliderDragging] = useState(false);

  useEffect(() => {
    if (!isBaseSizePresetOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (baseSizePresetDropdownRef.current && !baseSizePresetDropdownRef.current.contains(event.target as Node)) {
        setIsBaseSizePresetOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isBaseSizePresetOpen]);

  return (
    <div className={`section base-size-section ${isOpen ? 'section-open' : ''}`}>
      <div className="section-header" onClick={onToggleOpen}>
        <div className="section-header-titles-container">
          <IconComponent name="navigate-forward-24" size={24} className={`section-header-chevron ${isOpen ? 'open' : ''}`} />
          <span className="section-title">Base Size</span>
        </div>
        <div className="header-section-dropdown-container" ref={baseSizePresetDropdownRef}>
          <div className="custom-dropdown-container">
            <button
              className="input dropdown-trigger-button"
              onClick={(e) => {
                e.stopPropagation();
                setIsBaseSizePresetOpen(!isBaseSizePresetOpen);
              }}
              aria-label="Select base size"
            >
              <span className="dropdown-trigger-label">
                {`${desktopBaseSize} px`}
              </span>
            </button>
            {isBaseSizePresetOpen && (
              <div
                className="dropdown-list dropdown-list--opens-down"
                onMouseDown={(e) => e.preventDefault()}
              >
                <div className="dropdown-items-container base-size-items-container">
                  {baseSizePresetOptions.map(size => (
                    <button
                      key={size}
                      className={`dropdown-item ${desktopBaseSize === size ? 'selected' : ''}`}
                      onMouseDown={() => {
                        setDesktopBaseSize(size);
                        setIsBaseSizePresetOpen(false);
                      }}
                    >
                      <span className="dropdown-item-text-content">{`${size} px`}</span>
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
            <div className={`input-container-fixed ${isBaseSizeSliderDragging ? 'input-faded-out' : ''}`} style={{ width: "72px" }}>
              <input
                type="number"
                className="input number-input"
                value={desktopBaseSize}
                min={12}
                max={20}
                step={1}
                onChange={(e: TargetedEvent<HTMLInputElement, Event>) => {
                  let val = parseInt(e.currentTarget.value, 10);
                  if (isNaN(val)) val = desktopBaseSize;
                  val = Math.max(12, Math.min(val, 20));
                  setDesktopBaseSize(val);
                }}
                onMouseDown={(e) => e.stopPropagation()}
              />
            </div>
            <div className="custom-single-slider-tooltip-spacer"></div>
          </div>

          <div className="control-row control-row-no-gap">
            <div className="static-label-input-look align-left">Max</div>
            <div className="slider-container">
              <CustomSingleSliderComponent
                label="Max"
                min={12}
                max={20}
                value={desktopBaseSize}
                step={1}
                onChange={setDesktopBaseSize}
                displayDecimals={0}
                valueSuffix="px"
                dotValues={textMainSliderDotValues}
                onDragStateChange={setIsBaseSizeSliderDragging}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

