import { h, Fragment } from "preact";
import { useState, useEffect } from "preact/hooks";

// Types for preset data structure
export interface PresetData {
  id: string;
  name: string;
  primaryFont: string;
  primaryWeight: string;
  secondaryFont?: string;
  secondaryWeight?: string;
  createdAt: Date;
  svgPreview?: string; // NEW: JPG data URL for visual preview
  settings: {
    typography: {
      desktop: any;
      mobile: any;
    };
    fonts: {
      primaryFontFamily: string;
      primaryFontStyle: string;
      secondaryFontFamily?: string;
      secondaryFontStyle?: string;
      secondaryFontEnabled: boolean;
    };
    ui: {
      colorMode: 'light' | 'dark';
      showSpecLabels: boolean;
      namingConvention: string;
      lineHeightUnit: 'percent' | 'px';
      roundingGridSize: number;
    };
  };
}

interface LibraryScreenProps {
  setCurrentView: (view: 'landing' | 'main' | 'scanResults' | 'textInput' | 'textStyleAssignment' | 'designSystemImport' | 'smartMatchResults' | 'library') => void;
  IconComponent: any;
  savedPresets: PresetData[];
  setSavedPresets: (presets: PresetData[]) => void;
  onLoadPreset: (preset: PresetData) => void;
}

export function LibraryScreen({ 
  setCurrentView, 
  IconComponent,
  savedPresets,
  setSavedPresets,
  onLoadPreset
}: LibraryScreenProps) {
  const [isEditMode, setIsEditMode] = useState(false);
  const [expandedPresets, setExpandedPresets] = useState<Set<string>>(new Set()); // Track which previews are expanded

  const handlePresetClick = (preset: PresetData) => {
    console.log('[LibraryScreen] Loading preset:', preset.name);
    onLoadPreset(preset);
    setCurrentView('main');
  };

  const handleDeletePreset = (presetId: string) => {
    const presetToDelete = savedPresets.find(p => p.id === presetId);
    console.log('[LibraryScreen] Deleting preset:', presetToDelete?.name || presetId);
    
    // Filter out the deleted preset and update with persistence
    const updatedPresets = savedPresets.filter((p: PresetData) => p.id !== presetId);
    setSavedPresets(updatedPresets);
    
    console.log('[LibraryScreen] ✅ Preset deleted. Remaining presets:', updatedPresets.length);
  };

  const togglePreviewExpanded = (presetId: string, e: any) => {
    console.log('[LibraryScreen] Toggling preview for preset:', presetId);
    e.stopPropagation(); // Prevent triggering preset load
    e.preventDefault(); // Prevent any default behavior
    
    setExpandedPresets(prev => {
      const newSet = new Set(prev);
      const wasExpanded = newSet.has(presetId);
      if (wasExpanded) {
        newSet.delete(presetId);
        console.log('[LibraryScreen] Collapsing preview:', presetId);
      } else {
        newSet.add(presetId);
        console.log('[LibraryScreen] Expanding preview:', presetId);
      }
      return newSet;
    });
  };

  return (
    <div class="screen-container">
      {/* Header */}
      <div class="header-tabs-section">
        <div class="tab-row">
        <div class="header-title-group">
          <button 
            className="ghost-button"
            onClick={() => setCurrentView('main')} 
            aria-label="Back to generator"
          >
            <IconComponent name="return-24" size={24} />
            </button>
            <span class="section-title" style={{ fontWeight: "var(--font-weight-strong)" }}>
              Library ({savedPresets.length})
            </span>
          </div>
          <button 
            className="button-secondary-new"
            onClick={() => {
              setIsEditMode(!isEditMode);
              console.log('Edit mode toggled:', !isEditMode);
            }} 
            aria-label={isEditMode ? "Done editing" : "Edit presets"}
          >
            {isEditMode ? "Done" : "Edit"}
          </button>
        </div>
      </div>

      {/* Content */}
      <div class="main-content">
        {/* Preset Sections */}
          {savedPresets.length === 0 ? (
            <div style={{ 
              textAlign: 'center', 
              padding: 'var(--sizing-default-spacers-spacer-4)', 
              color: 'var(--text-inactive)' 
            }}>
              <p style={{ fontSize: 'var(--ui-font-size-small)', margin: '0' }}>
                No saved presets yet
              </p>
            </div>
          ) : (
          savedPresets.map((preset, index) => (
                <div 
                  key={preset.id} 
              className="section section-open library-section"
              style={{
                cursor: isEditMode ? 'default' : 'pointer'
              }}
              onClick={() => {
                if (!isEditMode) {
                  handlePresetClick(preset);
                }
              }}
            >
              {/* Header Row */}
              <div className="section-header" style={{ 
                cursor: 'pointer',
                backgroundColor: 'transparent',
                justifyContent: 'space-between',
                display: 'flex'
              }}>
                <span className="section-title" style={{ 
                  fontSize: 'var(--ui-font-size-small)',
                  fontWeight: 'var(--font-weight-mid)',
                  color: 'var(--text-default)',
                  flexGrow: 1
                }}>
                  {savedPresets.length - index}
                </span>
                {isEditMode ? (
                  <button 
                    className="ghost-button"
                    onClick={(e) => {
                      e.stopPropagation();
                      console.log('[LibraryScreen] Delete button clicked for preset:', preset.id);
                      handleDeletePreset(preset.id);
                    }}
                    aria-label={`Delete preset ${preset.name}`}
                    style={{ 
                      marginLeft: 'auto',
                      flexShrink: 0
                    }}
                  >
                    <IconComponent name="close-24" size={24} />
                  </button>
                ) : (
                  <IconComponent 
                    name="navigate-forward-24" 
                    size={24} 
                    style={{ 
                      color: 'var(--text-inactive)',
                      marginLeft: 'auto',
                      flexShrink: 0
                    }}
                  />
                )}
              </div>

                  {/* Content */}
              <div className="section-content">
                {/* Primary Font Row */}
                <div className="control-row">
                  <div className="control-label control-label--secondary">
                    {preset.primaryFont} {preset.primaryWeight}
                  </div>
                    </div>
                    
                {/* Secondary Font Row */}
                {preset.secondaryFont && preset.secondaryWeight && (
                  <div className="control-row">
                    <div className="control-label control-label--secondary">
                      {preset.secondaryFont} {preset.secondaryWeight}
                    </div>
                  </div>
                )}
                    
                {/* Preview Image Row */}
                {preset.svgPreview && (
                  <div className="control-row preview-image-container">
                    <div 
                      className={`preview-image-wrapper ${expandedPresets.has(preset.id) ? 'expanded' : 'collapsed'}`}
                      onClick={(e) => {
                        console.log('[LibraryScreen] Preview clicked for:', preset.id);
                        console.log('[LibraryScreen] Current expanded presets:', Array.from(expandedPresets));
                        console.log('[LibraryScreen] Is currently expanded:', expandedPresets.has(preset.id));
                        togglePreviewExpanded(preset.id, e);
                      }}
                    >
                      <img 
                        src={preset.svgPreview}
                        alt={`Preview for ${preset.name}`}
                        className="preview-image"
                      />
                      {/* Gradient shadow for better visibility */}
                      <div className="preview-gradient-shadow"></div>
                  </div>
                  </div>
                )}
                </div>
            </div>
          ))
          )}
      </div>
    </div>
  );
} 