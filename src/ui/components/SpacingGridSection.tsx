import { h, ComponentType } from "preact";
import { TargetedEvent } from 'preact/compat';

interface IconProps { name: string; size: number; className?: string; }

export interface SpacingGridSectionProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  IconComponent: ComponentType<IconProps>;
  // Spacing values
  spacingValues: {
    [key: string]: {
      name: string;
      desktop: number;
      mobile: number;
    };
  };
  onSpacingChange: (key: string, property: 'name' | 'desktop' | 'mobile', value: string | number) => void;
  // Section spacing values
  sectionSpacingValues: {
    [key: string]: {
      name: string;
      desktop: number;
      mobile: number;
    };
  };
  onSectionSpacingChange: (key: string, property: 'name' | 'desktop' | 'mobile', value: string | number) => void;
}

export function SpacingGridSection({
  isOpen,
  onToggleOpen,
  IconComponent,
  spacingValues,
  onSpacingChange,
  sectionSpacingValues,
  onSectionSpacingChange,
}: SpacingGridSectionProps) {

  return (
    <div className={`section spacing-grid-section ${isOpen ? 'section-open' : ''}`}>
      <div className="section-header" onClick={onToggleOpen}>
        <div className="section-header-titles-container">
          <IconComponent 
            name="navigate-forward-24" 
            size={24} 
            className={`section-header-chevron ${isOpen ? 'open' : ''}`} 
          />
          <span className="section-title">Variables</span>
        </div>
      </div>
      
      {isOpen && (
        <div className="section-content column">

          {/* Spacing Grid */}
          <div className="spacing-grid">
            <div className="grid-header-row">
              <div className="grid-header text-xs">Name</div>
              <div className="grid-header text-xs">Max <span className="grid-header-unit">px</span></div>
              <div className="grid-header text-xs">Min <span className="grid-header-unit">px</span></div>
            </div>

            {Object.entries(spacingValues).map(([key, spacing]) => (
              <div key={key} className="grid-style-row">
                <div className="grid-cell grid-cell-name">
                  <input
                    type="text"
                    className="input grid-input grid-input-name"
                    value={spacing.name}
                    onChange={(e: TargetedEvent<HTMLInputElement, Event>) => 
                      onSpacingChange(key, 'name', e.currentTarget.value)
                    }
                  />
                </div>
                <div className="grid-cell grid-cell-size">
                  <input
                    type="number"
                    className="input grid-input number-input"
                    value={spacing.desktop}
                    onChange={(e: TargetedEvent<HTMLInputElement, Event>) => 
                      onSpacingChange(key, 'desktop', parseFloat(e.currentTarget.value) || 0)
                    }
                  />
                </div>
                <div className="grid-cell grid-cell-size">
                  <input
                    type="number"
                    className="input grid-input number-input"
                    value={spacing.mobile}
                    onChange={(e: TargetedEvent<HTMLInputElement, Event>) => 
                      onSpacingChange(key, 'mobile', parseFloat(e.currentTarget.value) || 0)
                    }
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Section Spacing Grid */}
          <div className="spacing-grid" style={{ paddingTop: 'var(--sizing-default-spacers-spacer-2)' }}>
            <div className="grid-header-row">
              <div className="grid-header text-xs section-space-label">section-space</div>
              <div className="grid-header text-xs">Max <span className="grid-header-unit">px</span></div>
              <div className="grid-header text-xs">Min <span className="grid-header-unit">px</span></div>
            </div>

            {Object.entries(sectionSpacingValues).map(([key, spacing]) => (
              <div key={key} className="grid-style-row">
                <div className="grid-cell grid-cell-name">
                  <input
                    type="text"
                    className="input grid-input grid-input-name"
                    value={spacing.name}
                    onChange={(e: TargetedEvent<HTMLInputElement, Event>) => 
                      onSectionSpacingChange(key, 'name', e.currentTarget.value)
                    }
                  />
                </div>
                <div className="grid-cell grid-cell-size">
                  <input
                    type="number"
                    className="input grid-input number-input"
                    value={spacing.desktop}
                    onChange={(e: TargetedEvent<HTMLInputElement, Event>) => 
                      onSectionSpacingChange(key, 'desktop', parseFloat(e.currentTarget.value) || 0)
                    }
                  />
                </div>
                <div className="grid-cell grid-cell-size">
                  <input
                    type="number"
                    className="input grid-input number-input"
                    value={spacing.mobile}
                    onChange={(e: TargetedEvent<HTMLInputElement, Event>) => 
                      onSectionSpacingChange(key, 'mobile', parseFloat(e.currentTarget.value) || 0)
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

