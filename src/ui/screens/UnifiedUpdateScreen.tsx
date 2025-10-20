import { h, Fragment } from "preact";
import { useState, useRef, useEffect } from "preact/hooks";
import { Icon } from "../components/Icon";

interface UnifiedUpdateScreenProps {
  data: {
    textStyles?: Array<{
      styleName: string;
      styleId: string;
      currentSize: number;
      targetSize?: number;
      systemKey: string | null;
      needsUpdate: boolean;
    }>;
    variables: Array<{
      variableId: string;
      variableName: string;
      property: string;
      usedByStyles: string[];
      currentValue: number | string;
      isLocal: boolean;
      targetFontFamily?: string;
      availableWeights?: string[];
      availableFontFamilies?: string[];
    }>;
    newVariables?: Array<{
      variableName: string;
      property: string;
      targetValue: string;
      reason: string;
    }>;
    weightVariations: Array<{
      baseGroup: string;
      weights: string[];
      styles: { weight: string; styleName: string }[];
    }>;
    availableWeights: string[];
    availableFontFamilies: string[];
    targetFontFamily: string;
    detectedSystem: string;
    originalRequest: any;
    // NEW: target pixel sizes for size variables (e.g., {'font-size/text-main': 16, 'font-size/h1': 40})
    targetSizes?: { [variableName: string]: number };
  };
  onSubmit: (mapping: {
    variableMapping: { [variableId: string]: { action: 'preserve' | 'update' | 'disconnect'; newValue?: string } };
    weightMapping: { [originalWeight: string]: string };
    selectedWeightGroups: string[];
    newVariables?: Array<{
      variableName: string;
      property: string;
      targetValue: string;
    }>;
  }) => void;
  onCancel: () => void;
}

export function UnifiedUpdateScreen({ data, onSubmit, onCancel }: UnifiedUpdateScreenProps) {
  const { textStyles, variables, newVariables, weightVariations, availableWeights, availableFontFamilies, targetFontFamily, detectedSystem, targetSizes } = data;
  
  console.log('[UnifiedUpdateScreen] Received data:', {
    textStyleCount: textStyles?.length || 0,
    variableCount: variables.length,
    weightVariationCount: weightVariations.length,
    detectedSystem
  });
  
  // State for variable mappings
  const [variableMapping, setVariableMapping] = useState<{ [variableId: string]: { action: 'preserve' | 'update' | 'disconnect'; newValue?: string } }>(() => {
    const initialMapping: { [variableId: string]: { action: 'preserve' | 'update' | 'disconnect'; newValue?: string } } = {};
    variables.forEach(variable => {
      if (variable.property === 'fontFamily') {
        initialMapping[variable.variableId] = { action: 'update', newValue: targetFontFamily };
      } else if (variable.property === 'fontStyle') {
        const smartWeight = availableWeights.includes('Regular') ? 'Regular' : availableWeights[0] || 'Regular';
        initialMapping[variable.variableId] = { action: 'update', newValue: smartWeight };
      } else if (variable.variableName.startsWith('font-size/')) {
        const px = targetSizes?.[variable.variableName];
        if (px) {
          initialMapping[variable.variableId] = { action: 'update', newValue: String(px) };
        } else {
          initialMapping[variable.variableId] = { action: 'preserve' };
        }
      } else {
        initialMapping[variable.variableId] = { action: 'preserve' };
      }
    });
    return initialMapping;
  });
  
  // State for weight mappings
  const [weightMapping, setWeightMapping] = useState<{ [key: string]: string }>(() => {
    const initialMapping: { [key: string]: string } = {};
    
    // Get all unique weights from all weight variations
    const allWeights = new Set<string>();
    weightVariations.forEach(group => {
      group.weights.forEach(weight => allWeights.add(weight));
    });
    
    // Smart mapping for each weight
    Array.from(allWeights).forEach(weight => {
      if (availableWeights.includes(weight)) {
        initialMapping[weight] = weight; // Direct match
      } else {
        // Smart fallback mapping
        const mappings: { [key: string]: string[] } = {
          'Normal': ['Regular', 'Medium', 'Book'],
          'Regular': ['Normal', 'Medium', 'Book'],
          'Semi Bold': ['SemiBold', 'Semibold', 'Medium', 'Bold'],
          'Extra Bold': ['ExtraBold', 'Black', 'Heavy', 'Bold']
        };
        
        const candidates = mappings[weight] || ['Regular'];
        const match = candidates.find(candidate => availableWeights.includes(candidate));
        initialMapping[weight] = match || availableWeights[0] || 'Delete';
      }
    });
    
    return initialMapping;
  });
  
  // No need for selectedWeightGroups - we apply weight mappings to all relevant styles
  
  // Dropdown state management
  const [openDropdownKey, setOpenDropdownKey] = useState<string | null>(null);
  const [dropdownPosition, setDropdownPosition] = useState<{ 
    top?: number; 
    bottom?: number; 
    left?: number; 
    width?: number; 
  } | null>(null);
  const dropdownListRef = useRef<HTMLDivElement>(null);
  const activeDropdownTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Helper: prettify a font-size variable name to a display label
  const prettySizeVar = (name: string): string => {
    const raw = name.replace('font-size/', '');
    if (/^h[1-6]$/i.test(raw)) return raw.toUpperCase();
    if (raw.toLowerCase() === 'display') return 'Display';
    return raw
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  };

  const toggleDropdown = (event: h.JSX.TargetedMouseEvent<HTMLButtonElement>, key: string) => {
    const currentlyOpen = openDropdownKey === key;

    if (currentlyOpen) {
      setOpenDropdownKey(null);
      setDropdownPosition(null);
      activeDropdownTriggerRef.current = null;
    } else {
      setOpenDropdownKey(key);
      const button = event.currentTarget;
      activeDropdownTriggerRef.current = button;
      const buttonRect = button.getBoundingClientRect();
      
      // Calculate dropdown options
      let options: string[] = [];
      if (key.startsWith('var_')) {
        const variableId = key.replace('var_', '');
        const variable = variables.find(v => v.variableId === variableId);
        if (variable?.property === 'fontFamily') {
          options = availableFontFamilies;
        } else if (variable?.property === 'fontStyle') {
          options = availableWeights;
        } else if (variable?.variableName.startsWith('font-size/')) {
          const recommendedPx = targetSizes?.[variable.variableName];
          // Build a list from all target sizes so user can pick other generated presets
          const sizeEntries = Object.entries(targetSizes || {});
          const sizeLabels = sizeEntries
            .sort((a, b) => a[1] - b[1])
            .map(([n, px]) => `${prettySizeVar(n)} — ${px}`);
          const recLabel = recommendedPx !== undefined
            ? `${prettySizeVar(variable.variableName)} — ${recommendedPx}`
            : null;
          const unique = (arr: string[]) => Array.from(new Set(arr));
          options = unique([recLabel || '', ...sizeLabels]).filter(Boolean as any) as string[];
          options.push('Preserve', 'Disconnect');
        } else {
          options = ['Preserve', 'Disconnect'];
        }
      } else {
        // Weight mapping
        options = [...availableWeights, 'Delete'];
      }
      
      const dropdownHeightEstimate = 30 * options.length;
      const spaceBelow = window.innerHeight - buttonRect.bottom;
      const opensUpward = spaceBelow < dropdownHeightEstimate && buttonRect.top > dropdownHeightEstimate;

      const pos: typeof dropdownPosition = {
        left: buttonRect.left,
        width: buttonRect.width,
      };

      if (opensUpward) {
        pos.bottom = window.innerHeight - buttonRect.top;
      } else {
        pos.top = buttonRect.bottom;
      }
      setDropdownPosition(pos);
    }
  };

  const selectVariableMapping = (variableId: string, newValue: string) => {
    // Extract numeric value from labeled options (e.g., "Text Main — 16" becomes "16")
    let finalValue = newValue;
    if (newValue.includes('—')) {
      finalValue = newValue.split('—')[1]?.trim() || newValue;
    }
    
    setVariableMapping(prev => ({
      ...prev,
      [variableId]: { action: 'update', newValue: finalValue }
    }));
    setOpenDropdownKey(null);
    setDropdownPosition(null);
    activeDropdownTriggerRef.current = null;
  };

  const selectWeightMapping = (weight: string, newValue: string) => {
    setWeightMapping(prev => ({
      ...prev,
      [weight]: newValue
    }));
    setOpenDropdownKey(null);
    setDropdownPosition(null);
    activeDropdownTriggerRef.current = null;
  };

  // Handle outside clicks
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!openDropdownKey) return;

      if (
        dropdownListRef.current && !dropdownListRef.current.contains(event.target as Node) &&
        activeDropdownTriggerRef.current && !activeDropdownTriggerRef.current.contains(event.target as Node)
      ) {
        setOpenDropdownKey(null);
        setDropdownPosition(null);
        activeDropdownTriggerRef.current = null;
      }
    };
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [openDropdownKey]);

  const handleSubmit = () => {
    onSubmit({
      variableMapping,
      weightMapping,
      selectedWeightGroups: [], // No longer used - weight mappings apply to all relevant styles
      newVariables: newVariables // Pass new variables to be created
    });
  };

  const hasContent = variables.length > 0 || weightVariations.length > 0 || (newVariables && newVariables.length > 0);

  return (
    <Fragment>
      <div class="main-content">
        {/* Header */}
        <div class="header-tabs-section">
          <div class="tab-row">
            <div class="header-title-group">
              <button
                className="ghost-button"
                onClick={onCancel}
                aria-label="Back"
              >
                <Icon name="return-24" size={24} />
              </button>
              <span class="section-title" style={{ fontWeight: "var(--font-weight-strong)" }}>
                Update {detectedSystem} System
              </span>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div class="unified-update-content">
          
          {/* TEXT STYLES SECTION */}
          {textStyles && textStyles.length > 0 && (
            <div class="section">
              <div class="section-header" style={{ cursor: 'default' }}>
                <div class="section-header-titles-container">
                  <span class="section-title">Text Styles ({textStyles.length} found)</span>
                </div>
              </div>
              
              <div class="scan-results-list">
                {textStyles.map((style) => (
                  <div key={style.styleId} class="control-row control-row-with-dropdown">
                    <div class="control-row-label-group">
                      <span class="control-label">{style.styleName.split('/').pop()}</span>
                      <span class="control-row-arrow">{Math.round(style.currentSize)}px → {style.targetSize ? Math.round(style.targetSize) + 'px' : '—'}</span>
                    </div>
                  </div>
                ))}
              </div>
              
              {/* Weight variations below text styles if they exist */}
              {weightVariations.length > 0 && (
                <>
                  <div class="section-header">
                    <span class="section-title-small">
                      Weight Variations
                    </span>
                  </div>
                  <div class="scan-results-list">
                    {weightVariations[0].weights.map((weight) => (
                      <div key={weight} class="control-row control-row-with-dropdown">
                        <div class="control-row-label-group">
                          <span class="control-label">{weight}</span>
                          <span class="control-row-arrow">→</span>
                        </div>
                        
                        <div 
                          class="custom-dropdown-container header-section-dropdown-container" 
                          style={{
                            width: '180px',
                            flexShrink: 0
                          }}
                        >
                          <button
                            className="input dropdown-trigger-button"
                            onClick={(e) => { e.stopPropagation(); toggleDropdown(e, weight); }}
                          >
                            <span class="dropdown-trigger-label">
                              {weightMapping[weight]}
                            </span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
          
          {/* VARIABLES SECTION */}
          {variables.length > 0 && (
            <div class="section">
              <div class="section-header" style={{ cursor: 'default' }}>
                <div class="section-header-titles-container">
                  <span class="section-title">Variables</span>
                </div>
              </div>
              
              {/* Font Family Variables */}
              {(() => {
                const fontFamilyVars = variables.filter(v => v.property === 'fontFamily');
                return fontFamilyVars.length > 0 ? (
                  <>
                    <div class="subsection-header">
                      <span class="section-title-small">
                        Font Family ({fontFamilyVars.length} found)
                      </span>
                    </div>
                    
                    <div class="scan-results-list">
                      {fontFamilyVars.map((variable) => (
                        <div key={variable.variableId} class="control-row control-row-with-dropdown">
                          <div class="control-row-label-group">
                            <span class="control-label">{variable.variableName}</span>
                            <span class="control-row-arrow">{variable.currentValue} →</span>
                          </div>
                          
                          <div 
                            class="custom-dropdown-container header-section-dropdown-container" 
                            style={{
                              width: '180px',
                              flexShrink: 0
                            }}
                          >
                            <button
                              className="input dropdown-trigger-button"
                              onClick={(e) => { e.stopPropagation(); toggleDropdown(e, `var_${variable.variableId}`); }}
                            >
                              <span class="dropdown-trigger-label">
                                {(() => {
                                  const mapping = variableMapping[variable.variableId];
                                  if (variable.variableName.startsWith('font-size/') && mapping?.newValue) {
                                    return `${prettySizeVar(variable.variableName)} — ${mapping.newValue}`;
                                  }
                                  return mapping?.newValue || 'Preserve';
                                })()}
                              </span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : null;
              })()}

              {/* New Variables to be Created */}
              {newVariables && newVariables.length > 0 && (
                <>
                  <div class="subsection-header">
                    <span class="section-title-small">
                      New Variables ({newVariables.length} to be created)
                    </span>
                  </div>
                  
                  <div class="scan-results-list">
                    {newVariables.map((newVar, index) => (
                      <div key={`new-var-${index}`} class="control-row control-row-with-dropdown">
                        <div class="control-row-label-group">
                          <span class="control-label">{newVar.variableName} ✨</span>
                          <span class="control-row-arrow">New →</span>
                        </div>
                        
                        <div 
                          class="custom-dropdown-container header-section-dropdown-container" 
                          style={{
                            width: '180px',
                            flexShrink: 0
                          }}
                        >
                          <div
                            className="input dropdown-trigger-button"
                            style={{ cursor: 'default', backgroundColor: 'var(--background-muted)' }}
                          >
                            <span class="dropdown-trigger-label">
                              {newVar.targetValue}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* Font Weight Variables */}
              {(() => {
                const fontStyleVars = variables.filter(v => v.property === 'fontStyle' || v.property === 'fontWeight');
                return fontStyleVars.length > 0 ? (
                  <>
                    <div class="subsection-header">
                      <span class="section-title-small">
                        Font Weights ({fontStyleVars.length} found)
                      </span>
                    </div>
                    
                    <div class="scan-results-list">
                      {fontStyleVars.map((variable) => (
                        <div key={variable.variableId} class="control-row control-row-with-dropdown">
                          <div class="control-row-label-group">
                            <span class="control-label">{variable.variableName}</span>
                            <span class="control-row-arrow">{variable.currentValue} →</span>
                          </div>
                          
                          <div 
                            class="custom-dropdown-container header-section-dropdown-container" 
                            style={{
                              width: '180px',
                              flexShrink: 0
                            }}
                          >
                            <button
                              className="input dropdown-trigger-button"
                              onClick={(e) => { e.stopPropagation(); toggleDropdown(e, `var_${variable.variableId}`); }}
                            >
                              <span class="dropdown-trigger-label">
                                {variableMapping[variable.variableId]?.newValue || 'Preserve'}
                              </span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : null;
              })()}

              {/* Font Size Variables */}
              {(() => {
                const sizeVars = variables.filter(v => v.property !== 'fontFamily' && v.property !== 'fontStyle' && v.property !== 'fontWeight');
                return sizeVars.length > 0 ? (
                  <>
                    <div class="subsection-header">
                      <span class="section-title-small">
                        Font Sizes ({sizeVars.length} found)
                      </span>
                    </div>
                    
                    <div class="scan-results-list">
                      {sizeVars.map((variable) => (
                        <div key={variable.variableId} class="control-row control-row-with-dropdown">
                          <div class="control-row-label-group">
                            <span class="control-label">{variable.variableName}</span>
                            <span class="control-row-arrow">{variable.currentValue} →</span>
                          </div>
                          
                          <div 
                            class="custom-dropdown-container header-section-dropdown-container" 
                            style={{
                              width: '180px',
                              flexShrink: 0
                            }}
                          >
                            <button
                              className="input dropdown-trigger-button"
                              onClick={(e) => { e.stopPropagation(); toggleDropdown(e, `var_${variable.variableId}`); }}
                            >
                              <span class="dropdown-trigger-label">
                                {(() => {
                                  const mapping = variableMapping[variable.variableId];
                                  if (variable.variableName.startsWith('font-size/') && mapping?.newValue) {
                                    // Show labeled format for size variables
                                    return `${prettySizeVar(variable.variableName)} — ${mapping.newValue}`;
                                  }
                                  return mapping?.newValue || 'Preserve';
                                })()}
                              </span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : null;
              })()}
            </div>
          )}

          {/* No content found */}
          {!hasContent && (
            <div class="no-content-message">
              <span>No variables or weight variations found in this document.</span>
              <br />
              <span class="no-content-subtitle">
                Standard style update will be applied.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div class="footer-fixed">
        <div class="footer-row footer-top-row">
          <div class="footer-button-group">
            <button 
              class="button button-secondary" 
              onClick={onCancel}
            >
              Cancel
            </button>
            <button 
              class="button button-primary" 
              onClick={handleSubmit}
            >
              Update Variables
            </button>
          </div>
        </div>
        <div className="footer-row footer-bottom-row">
          <div className="footer-button-group footer-secondary-button-group">
            <button 
              className="button-secondary-new with-icon" 
              disabled 
              style={{ color: 'var(--text-inactive)', pointerEvents: 'none' }}
            >
              <Icon name="updates-24" size={24} />
              Update text
            </button>
            <button 
              className="button-secondary-new" 
              disabled 
              style={{ color: 'var(--text-inactive)', pointerEvents: 'none' }}
            >
              Dark
            </button>
            <button 
              className="button-secondary-new" 
              disabled 
              style={{ color: 'var(--text-inactive)', pointerEvents: 'none' }}
            >
              Hide specs
            </button>
          </div>
          <button className="button-secondary-new with-icon">
            <Icon name="export-small-24" size={24} />
            Export
          </button>
        </div>
      </div>

      {/* Dropdown list */}
      {openDropdownKey && dropdownPosition && (
        <div
          ref={dropdownListRef}
          className="dropdown-list"
          style={{
            position: 'fixed',
            top: dropdownPosition.top !== undefined ? `${dropdownPosition.top}px` : 'auto',
            bottom: dropdownPosition.bottom !== undefined ? `${dropdownPosition.bottom}px` : 'auto',
            left: dropdownPosition.left !== undefined ? `${dropdownPosition.left}px` : 'auto',
            width: dropdownPosition.width !== undefined ? `${dropdownPosition.width}px` : 'auto',
            zIndex: 1000,
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="dropdown-items-container">
            {openDropdownKey.startsWith('var_') ? (
              // Variable dropdown options
              (() => {
                const variableId = openDropdownKey.replace('var_', '');
                const variable = variables.find(v => v.variableId === variableId);
                if (variable?.property === 'fontFamily') {
                  return availableFontFamilies.map(family => (
                    <button
                      key={family}
                      className={`dropdown-item ${variableMapping[variableId]?.newValue === family ? 'selected' : ''}`}
                      onMouseDown={() => selectVariableMapping(variableId, family)}
                    >
                      <span className="dropdown-item-text-content">{family}</span>
                    </button>
                  ));
                } else if (variable?.property === 'fontStyle') {
                  return availableWeights.map(weight => (
                    <button
                      key={weight}
                      className={`dropdown-item ${variableMapping[variableId]?.newValue === weight ? 'selected' : ''}`}
                      onMouseDown={() => selectVariableMapping(variableId, weight)}
                    >
                      <span className="dropdown-item-text-content">{weight}</span>
                    </button>
                  ));
                } else if (variable?.variableName.startsWith('font-size/')) {
                  // Build labeled options for size variables
                  const recommendedPx = targetSizes?.[variable.variableName];
                  const sizeEntries = Object.entries(targetSizes || {});
                  const sizeLabels = sizeEntries
                    .sort((a, b) => a[1] - b[1])
                    .map(([n, px]) => `${prettySizeVar(n)} — ${px}`);
                  const recLabel = recommendedPx !== undefined
                    ? `${prettySizeVar(variable.variableName)} — ${recommendedPx}`
                    : null;
                  const unique = (arr: string[]) => Array.from(new Set(arr));
                  const options = unique([recLabel || '', ...sizeLabels]).filter(Boolean as any) as string[];
                  options.push('Preserve', 'Disconnect');
                  
                  // Get current mapping to check selection
                  const currentMapping = variableMapping[variableId];
                  const currentPxValue = currentMapping?.newValue;
                  
                  return options.map(option => {
                    // Check if this option is selected
                    let isSelected = false;
                    if (option === 'Preserve' || option === 'Disconnect') {
                      isSelected = option === currentPxValue;
                    } else {
                      // Extract px value from label like "Text Main — 16"
                      const optionPx = option.split('—')[1]?.trim();
                      isSelected = optionPx === currentPxValue;
                    }
                    
                    return (
                      <button
                        key={option}
                        className={`dropdown-item ${isSelected ? 'selected' : ''}`}
                        onMouseDown={() => selectVariableMapping(variableId, option)}
                      >
                        <span className="dropdown-item-text-content">{option}</span>
                      </button>
                    );
                  });
                }
                return null;
              })()
            ) : (
              // Weight mapping dropdown options
              <>
                {availableWeights.map(weight => (
                  <button
                    key={weight}
                    className={`dropdown-item ${weightMapping[openDropdownKey] === weight ? 'selected' : ''}`}
                    onMouseDown={() => selectWeightMapping(openDropdownKey, weight)}
                  >
                    <span className="dropdown-item-text-content">{weight}</span>
                  </button>
                ))}
                <button
                  key="delete"
                  className={`dropdown-item ${weightMapping[openDropdownKey] === 'Delete' ? 'selected' : ''}`}
                  onMouseDown={() => selectWeightMapping(openDropdownKey, 'Delete')}
                  style={{ color: 'var(--text-danger)' }}
                >
                  <span className="dropdown-item-text-content">Delete</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </Fragment>
  );
} 