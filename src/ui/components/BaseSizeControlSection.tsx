import { h, Fragment, ComponentType } from "preact";
import { useState, useRef, useEffect } from "preact/hooks";
import { TargetedEvent } from 'preact/compat';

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

// Constants that might be passed as props or defined locally if not dynamic
const baseSizePresetOptions = [12, 13, 14, 15, 16, 17, 18, 19, 20];
// textMainSliderDotValues would also be needed, either passed as prop or calculated/defined here
// For now, let's assume textMainSliderDotValues is passed as a prop.

export interface BaseSizeControlSectionProps {
  activeMode: 'desktop' | 'mobile';
  desktopBaseSize: number;
  setDesktopBaseSize: (value: number) => void;
  mobileBaseSize: number;
  setMobileBaseSize: (value: number) => void;
  isOpen: boolean; // Equivalent to openSections.baseSize
  onToggleOpen: () => void; // Equivalent to toggleSection('baseSize')
  textMainSliderDotValues: number[];
  IconComponent: ComponentType<IconProps>; // Pass Icon as a component prop
  CustomSingleSliderComponent: ComponentType<CustomSingleSliderProps>; // Pass CustomSingleSlider as a component prop
}

export function BaseSizeControlSection({
  activeMode,
  desktopBaseSize,
  setDesktopBaseSize,
  mobileBaseSize,
  setMobileBaseSize,
  isOpen,
  onToggleOpen,
  textMainSliderDotValues,
  IconComponent, // Destructure the passed components
  CustomSingleSliderComponent,
}: BaseSizeControlSectionProps) {
  const [isBaseSizePresetOpen, setIsBaseSizePresetOpen] = useState(false);
  const baseSizePresetDropdownRef = useRef<HTMLDivElement>(null);
  const [isBaseSizeSliderDragging, setIsBaseSizeSliderDragging] = useState(false);

  // ADDED: useEffect for Base Size Preset Dropdown Outside Click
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
  // --- END ADDED useEffect ---

  const currentBaseSize = activeMode === 'desktop' ? desktopBaseSize : mobileBaseSize;
  const setCurrentBaseSize = activeMode === 'desktop' ? setDesktopBaseSize : setMobileBaseSize;

  return (
    <div className={`section base-size-section ${isOpen ? 'section-open' : ''}`}>
      <div className="section-header" onClick={onToggleOpen}>
        <div className="section-header-titles-container">
          <IconComponent name="navigate-forward-24" size={24} className={`section-header-chevron ${isOpen ? 'open' : ''}`} />
          <span className="section-title">Base size</span>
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
                {`${currentBaseSize} px`}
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
                      className={`dropdown-item ${currentBaseSize === size ? 'selected' : ''}`}
                      onMouseDown={() => {
                        setCurrentBaseSize(size);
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
                id={activeMode === 'desktop' ? "desktopBaseSizeInput" : "mobileBaseSizeInput"}
                className="input number-input"
                value={currentBaseSize}
                min={12}
                max={20}
                step={1}
                onChange={(e: TargetedEvent<HTMLInputElement, Event>) => {
                  let val = parseInt(e.currentTarget.value, 10);
                  if (isNaN(val)) val = currentBaseSize;
                  val = Math.max(12, Math.min(val, 20));
                  setCurrentBaseSize(val);
                }}
                onMouseDown={(e) => e.stopPropagation()}
              />
            </div>
            <div className="custom-single-slider-tooltip-spacer"></div>
          </div>

          <div className="control-row control-row-no-gap">
            <div className="static-label-input-look align-left">Text Main</div>
            <div className="slider-container">
              <CustomSingleSliderComponent
                label="Text Main"
                min={12}
                max={20}
                value={currentBaseSize}
                step={1}
                onChange={(newValue: number) => { // Explicitly type newValue
                  setCurrentBaseSize(newValue);
                }}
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