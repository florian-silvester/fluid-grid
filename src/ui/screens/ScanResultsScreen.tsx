import { h, Fragment } from "preact";
import { useState, useCallback, useEffect, useRef } from "preact/hooks";
import { emit, on } from "@create-figma-plugin/utilities";
import { Icon } from "../components/Icon";
import { TypographySystem, DetectedTextStyle } from "../../core/types"; // Assuming types are in types.ts
import { detectDesignSystem, getSystemStyleOptions, getDesignSystemHandler } from "../../design-systems";
import { STYLE_KEYS } from "../../core/constants";
import { useAppStore } from "../store/appStore";
// import { TypographyStyle } from "../types"; // Import types as needed

// Ensure DetectedTextStyle is defined or imported here
// MOVED to shared types

// Props for this new screen
interface ScanResultsScreenProps {
  setCurrentView: (view: 'landing' | 'main' | 'scanResults') => void;
  initialDetectedStyles: DetectedTextStyle[]; // ADDED: Prop to receive scanned styles
  targetSystemDefinition: TypographySystem; // ADDED PROP
  apiKeyFromStorage?: string | null; // ADDED: Prop to receive API key from parent
  namingConventionOptions: string[]; // ADDED: For design system dropdown
  onApplyCompleteAndNavigating?: (data: { 
    estimatedRatio?: number; 
    baseSizeInPx?: number; 
    largeSizeInPx?: number; 
    primaryScannedFontFamily?: string;
    primaryScannedFontStyle?: string;
    detectedNamingConvention?: string;
  }) => void;
  onScanComplete: (data: { 
    success: boolean; 
    detectedStyles: DetectedTextStyle[]; 
    message?: string; 
    primaryScannedFontFamily?: string; 
    primaryScannedFontStyle?: string;
    primaryScannedBaseSize?: number;
  }) => void;
}

// Mock data for found styles
const mockFoundStyles = [
  { id: "1", size: "11px", instances: "11 instances", mappedSystemStyle: "H0" },
  { id: "2", size: "11px", instances: "11 instances", mappedSystemStyle: "H1" },
  { id: "3", size: "11px", instances: "11 instances", mappedSystemStyle: "H2" },
  { id: "4", size: "11px", instances: "11 instances", mappedSystemStyle: "H3" },
  { id: "5", size: "11px", instances: "11 instances", mappedSystemStyle: "H4" },
];

// Removed: hardcoded systemStyleOptions - now using getSystemStyleOptions(selectedSystem)

export interface FoundStyleData extends DetectedTextStyle {
  sizeDisplay: string; // e.g., "11px"
  styleName: string | null; // e.g., "H1" or null if no style
  isOpen: boolean;
  mappedSystemStyle: string; // The style it maps to in your design system
}

// NEW: Interface for Auto Match Styles event payload
export interface AutoMatchStylesEvent {
  apiKey: string;
  stylesToMatch: FoundStyleData[]; // Send the current state of found styles
}

// For now, assuming AutoMatchResultsEvent might need to be defined here or imported if not in types.ts
interface AutoMatchResultsEvent {
  success: boolean;
  updatedStyles?: FoundStyleData[]; // Expecting the full FoundStyleData structure back
  message?: string;
}

// NEW: Interface for Save API Key event payload (can be moved to types.ts)
export interface SaveApiKeyEvent {
  apiKey: string;
}

// NEW: Interface for Loaded Settings event from main.ts
interface LoadedSettingsEvent {
  apiKey?: string | null;
}

// NEW: Interface for Normalize Frame Styles event payload
export interface NormalizeFrameStylesEvent {
  representativeStyles: FoundStyleData[]; // Send the current state of found styles (which includes full style details)
}

// NEW: Interface for the event to main.ts
export interface ApplySystemStylesToFrameEvent {
  mappedDetectedStyles: FoundStyleData[];
  targetSystemDefinition: TypographySystem;
}

export function ScanResultsScreen({ 
  setCurrentView,
  initialDetectedStyles,
  targetSystemDefinition, // ADDED PROP
  apiKeyFromStorage, // ADDED: Prop to receive API key from parent
  namingConventionOptions, // ADDED: For design system dropdown
  onApplyCompleteAndNavigating, // RE-ADD: Callback prop
  onScanComplete // ADDED: For scan button
}: ScanResultsScreenProps) {
  
  // const [apiKey, setApiKey] = useState<string>(""); // OLD API key state - REMOVED
  const [foundStylesData, setFoundStylesData] = useState<FoundStyleData[]>(() => 
    initialDetectedStyles
      .slice() // Create a shallow copy to avoid mutating the prop directly
      .sort((a, b) => b.fontSize - a.fontSize) // Sort by fontSize descending
      .map(style => ({
        ...style,
        sizeDisplay: `${style.fontSize}px`, 
        styleName: style.nodeName && style.nodeName !== "No Style" ? style.nodeName : null,
        isOpen: false, 
        mappedSystemStyle: "None" 
      }))
  );

  // Update foundStylesData if initialDetectedStyles prop changes, now with sorting
  useEffect(() => {
    setFoundStylesData(
      initialDetectedStyles
        .slice() // Create a shallow copy
        .sort((a, b) => b.fontSize - a.fontSize) // Sort by fontSize descending
        .map(style => ({
          ...style,
          sizeDisplay: `${style.fontSize}px`,
          styleName: style.nodeName && style.nodeName !== "No Style" ? style.nodeName : null,
          isOpen: false,
          mappedSystemStyle: "None" 
        }))
    );
  }, [initialDetectedStyles]);

  // State for API key modal
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  const [footerApiKey, setFooterApiKey] = useState(""); // Initialize as empty string
  const [isAutoMatching, setIsAutoMatching] = useState(false); // NEW: Loading state for auto-match
  const [isApplyingMatches, setIsApplyingMatches] = useState(false); // NEW: Loading state for apply matches
  const [isScanning, setIsScanning] = useState(false); // NEW: Loading state for scanning
  
  // NEW: Design system dropdown state  
  const [selectedSystem, setSelectedSystem] = useState<string>('Default Naming');
  const [isSystemDropdownOpen, setIsSystemDropdownOpen] = useState(false);
  const [isAutoDetected, setIsAutoDetected] = useState(false);
  // --- NEW: Dropdown positioning ---
  const [dropdownPosition, setDropdownPosition] = useState<{ top?: number; bottom?: number; left?: number; width?: number; } | null>(null);
  const dropdownListRef = useRef<HTMLDivElement>(null);
  const activeDropdownTriggerRef = useRef<HTMLButtonElement | null>(null);
  // --- END NEW ---

  // Debounce logic for highlighting
  const highlightTimeoutRef = useRef<number | null>(null);

  const handleMouseEnter = (itemId: string) => {
    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
    }
    highlightTimeoutRef.current = window.setTimeout(() => {
      console.log(`[ScanResultsScreen] Debounced Mouse enter row: ${itemId}`);
      emit('HIGHLIGHT_DETECTED_STYLE_GROUP', { aggregationKey: itemId });
    }, 150); // 150ms delay
  };

  const handleMouseLeave = () => {
    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
    }
    console.log(`[ScanResultsScreen] Mouse leave`);
    emit('CLEAR_STYLE_HIGHLIGHTS');
  };

  // NEW: Effect to update footerApiKey when apiKeyFromStorage prop changes
  useEffect(() => {
    if (apiKeyFromStorage) {
      setFooterApiKey(apiKeyFromStorage);
      console.log('[ScanResultsScreen] API key set from prop:', apiKeyFromStorage);
    }
  }, [apiKeyFromStorage]);

  // NEW: Auto-detect design system on screen load (BEFORE scanning)
  useEffect(() => {
    console.log('[ScanResultsScreen] 🔍 Auto-detecting design system on screen load...');
    emit('GET_LOCAL_TEXT_STYLES_FOR_SCAN_DETECTION');
  }, []); // Run once on mount

  // NEW: Listener for auto-detection results
  useEffect(() => {
    const handleDetectionResult = on('SCAN_DETECTION_RESULT', (data: { detectedSystem: string }) => {
      console.log('[ScanResultsScreen] 🎯 Auto-detection result:', data.detectedSystem);
      if (data.detectedSystem !== 'Default Naming') {
        setSelectedSystem(data.detectedSystem);
        setIsAutoDetected(true);
        console.log(`[ScanResultsScreen] ✅ Auto-detected and set: ${data.detectedSystem}`);
      }
    });

    return () => {
      handleDetectionResult();
    };
  }, []);

  const handleBack = useCallback(() => {
    const prev = useAppStore.getState().popPrevious();
    if (prev) {
      setCurrentView(prev as any);
      return;
    }
    setCurrentView('main');
  }, [setCurrentView]);

  const toggleDropdown = (event: h.JSX.TargetedMouseEvent<HTMLButtonElement>, id: string) => {
    const currentlyOpen = foundStylesData.find(s => s.id === id)?.isOpen;

    setFoundStylesData(prevData => 
      prevData.map(style => 
        style.id === id ? { ...style, isOpen: !currentlyOpen } : { ...style, isOpen: false }
      )
    );

    if (currentlyOpen) {
      setDropdownPosition(null);
      activeDropdownTriggerRef.current = null;
    } else {
      const button = event.currentTarget;
      activeDropdownTriggerRef.current = button;
      const buttonRect = button.getBoundingClientRect();
      const currentSystemOptions = getSystemStyleOptions(selectedSystem);
      
      // Improved positioning logic (same as DesignSystemImportScreen)
      const maxDropdownHeight = 240; // Max height before scrolling (8 items * 30px)
      const estimatedHeight = Math.min(currentSystemOptions.length * 30, maxDropdownHeight);
      const viewportHeight = window.innerHeight;
      const spaceBelow = viewportHeight - buttonRect.bottom - 20; // 20px buffer
      const spaceAbove = buttonRect.top - 20; // 20px buffer
      
      // Determine if dropdown should open upward
      const shouldOpenUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
      
      // Calculate horizontal position to prevent overflow
      const viewportWidth = window.innerWidth;
      const dropdownWidth = buttonRect.width;
      let leftPosition = buttonRect.left;
      
      // Adjust if dropdown would overflow right edge
      if (leftPosition + dropdownWidth > viewportWidth - 20) {
        leftPosition = viewportWidth - dropdownWidth - 20;
      }
      
      // Ensure it doesn't go off the left edge
      if (leftPosition < 20) {
        leftPosition = 20;
      }

      const pos: typeof dropdownPosition = {
        left: leftPosition,
        width: dropdownWidth,
      };

      if (shouldOpenUpward) {
        pos.bottom = viewportHeight - buttonRect.top;
      } else {
        pos.top = buttonRect.bottom;
      }
      setDropdownPosition(pos);
    }
  };

  const selectStyle = (id: string, selectedStyle: string) => {
    setFoundStylesData(prevData =>
      prevData.map(style =>
        style.id === id ? { ...style, mappedSystemStyle: selectedStyle, isOpen: false } : style
      )
    );
    setDropdownPosition(null);
    activeDropdownTriggerRef.current = null;
  };
  
  // Ref for handling outside clicks for all dropdowns in the list
  const dropdownsContainerRef = useRef<HTMLDivElement>(null);
  
  // NEW: Ref for system dropdown
  const systemDropdownRef = useRef<HTMLDivElement>(null);
  
  // Handle outside click for system dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (systemDropdownRef.current && !systemDropdownRef.current.contains(event.target as Node)) {
        setIsSystemDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isSystemDropdownOpen]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const isDropdownOpen = foundStylesData.some(style => style.isOpen);
      if (!isDropdownOpen) return;

      if (
        dropdownListRef.current && !dropdownListRef.current.contains(event.target as Node) &&
        activeDropdownTriggerRef.current && !activeDropdownTriggerRef.current.contains(event.target as Node)
      ) {
        // Clicked outside: close all dropdowns
        setFoundStylesData(prevData => prevData.map(style => ({ ...style, isOpen: false })));
        setDropdownPosition(null);
        activeDropdownTriggerRef.current = null;
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    
    // REMOVED: Listener for LOADED_SETTINGS (now handled by parent)
    /*
    const handleLoadedSettings = on('LOADED_SETTINGS', (settings: LoadedSettingsEvent) => {
      console.log('[ScanResultsScreen] Received LOADED_SETTINGS:', settings);
      if (settings.apiKey) {
        setFooterApiKey(settings.apiKey);
      }
    });
    */

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      // handleLoadedSettings(); // REMOVED: Cleanup loaded settings listener
    };
  }, [foundStylesData]);

  const toggleApiKeyModal = () => {
    setIsApiKeyModalOpen(!isApiKeyModalOpen);
  };

  // Placeholder handlers for modal CTAs
  const handleClearApiKey = () => setFooterApiKey("");
  const handleApplyApiKeyInModal = () => { 
    console.log("Saving and Applying API Key from modal:", footerApiKey);
    emit("SAVE_API_KEY", { apiKey: footerApiKey } as SaveApiKeyEvent); // Emit event to main.ts
    toggleApiKeyModal(); // Close modal after initiating save
  };

  const handleAutoMatch = useCallback(() => {
    if (!footerApiKey) {
      console.warn("Auto Match clicked, but no API key is entered.");
      // Optionally, open the API key modal here if it's not already open
      // setIsApiKeyModalOpen(true);
      // Or show a more user-friendly message in the UI
      alert("Please enter your API key first using the 'API Key' button in the footer.");
      return;
    }
    console.log("Auto Match clicked. API Key:", footerApiKey, "Styles:", foundStylesData);
    setIsAutoMatching(true);
    emit("AUTO_MATCH_STYLES", { apiKey: footerApiKey, stylesToMatch: foundStylesData } as AutoMatchStylesEvent);
    // We'll need a listener for AUTO_MATCH_RESULTS to set isAutoMatching back to false
  }, [footerApiKey, foundStylesData]);

  const handleApplyMatches = useCallback(() => {
    console.log("Apply Matches clicked. Mappings:", foundStylesData, "Target System:", targetSystemDefinition);
    if (!targetSystemDefinition || Object.keys(targetSystemDefinition).length === 0) {
      alert("Target system styles are not defined. Please check plugin settings.");
      return;
    }
    if (!foundStylesData || foundStylesData.length === 0) {
      alert("No detected styles to apply.");
      return;
    }
    setIsApplyingMatches(true); // Set loading state

    // First, clear any active highlights to restore the original selection.
    emit('CLEAR_STYLE_HIGHLIGHTS');

    // Use a short timeout to ensure Figma's main thread has time to process the
    // selection change from CLEAR_STYLE_HIGHLIGHTS before we proceed.
    setTimeout(() => {
      emit("APPLY_SYSTEM_STYLES_TO_FRAME", { 
        mappedDetectedStyles: foundStylesData, 
        targetSystemDefinition: targetSystemDefinition,
        namingConvention: selectedSystem // ADDED: Pass the detected/selected naming convention
      } as ApplySystemStylesToFrameEvent);
    }, 100); // 100ms delay

  }, [foundStylesData, targetSystemDefinition]);

  // NEW: Handler for the Scan button
  const handleScanFrame = useCallback(() => {
    console.log('[ScanResultsScreen] Scan Frame button clicked.');
    setIsScanning(true);
    emit("SCAN_SELECTED_FRAME"); 
  }, []);
  
  // NEW: Handler for design system selection
  const handlePresetSelection = (systemName: string) => {
    setSelectedSystem(systemName);
    setIsSystemDropdownOpen(false);
    setIsAutoDetected(false); // Clear auto-detected flag on manual selection
    
    console.log('[ScanResultsScreen] Design system changed to:', systemName);
  };
  
  // NEW: Fuzzy matching helper functions
  const normalizeStyleName = useCallback((name: string): string => {
    return name
      .toLowerCase()
      .replace(/[\s\-_]/g, '') // Remove spaces, hyphens, underscores
      .replace(/0/g, '') // "H01" → "H1" 
      .replace(/heading/g, 'h') // "Heading 1" → "h1"
      .replace(/display/g, STYLE_KEYS.DISPLAY) // Keep display as is
      .replace(/text/g, 't') // "Text Large" → "tlarge"
      .replace(/large/g, 'l')
      .replace(/small/g, 's')
      .replace(/main/g, 'm')
      .replace(/micro/g, STYLE_KEYS.MICRO)
      .replace(/tiny/g, 't');
  }, []);

  const calculateSimilarity = useCallback((str1: string, str2: string): number => {
    if (str1 === str2) return 1.0;
    
    // Simple Levenshtein distance-based similarity
    const maxLength = Math.max(str1.length, str2.length);
    if (maxLength === 0) return 1.0;
    
    const distance = levenshteinDistance(str1, str2);
    return 1 - (distance / maxLength);
  }, []);

  const levenshteinDistance = useCallback((str1: string, str2: string): number => {
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));
    
    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;
    
    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,     // deletion
          matrix[j - 1][i] + 1,     // insertion
          matrix[j - 1][i - 1] + indicator  // substitution
        );
      }
    }
    
    return matrix[str2.length][str1.length];
  }, []);

  const fuzzyMatchStyleName = useCallback((nodeName: string, systemOptions: string[]): string | null => {
    if (!nodeName || nodeName.trim() === '') return null;
    
    const normalized = normalizeStyleName(nodeName);
    console.log(`[ScanResultsScreen] 🔍 Fuzzy matching "${nodeName}" (normalized: "${normalized}")`);
    
    let bestMatch = null;
    let bestScore = 0;
    
    for (const option of systemOptions) {
      if (option === "None") continue;
      
      const normalizedOption = normalizeStyleName(option);
      const similarity = calculateSimilarity(normalized, normalizedOption);
      
      console.log(`[ScanResultsScreen]   - "${option}" (normalized: "${normalizedOption}") → similarity: ${similarity.toFixed(2)}`);
      
      if (similarity > bestScore && similarity > 0.6) { // 60% similarity threshold
        bestScore = similarity;
        bestMatch = option;
      }
    }
    
    if (bestMatch) {
      console.log(`[ScanResultsScreen] ✅ Best fuzzy match: "${nodeName}" → "${bestMatch}" (score: ${bestScore.toFixed(2)})`);
    } else {
      console.log(`[ScanResultsScreen] ❌ No fuzzy match found for "${nodeName}"`);
    }
    
    return bestMatch;
  }, [normalizeStyleName, calculateSimilarity]);

  // HELPER: Consolidate similar font sizes (11.25 ≈ 11.275 → 11)
  const consolidateSize = (size: number): number => {
    return Math.round(size * 2) / 2; // Round to nearest 0.5
  };

  // HELPER: Analyze scanned sizes to understand the design system hierarchy
  const analyzeTypographyHierarchy = (styles: DetectedTextStyle[]) => {
    // Consolidate sizes first
    const consolidatedSizes = styles.map(s => consolidateSize(s.fontSize));
    const uniqueSizes = Array.from(new Set(consolidatedSizes)).sort((a, b) => b - a);

    console.log('[ScanResultsScreen] 📊 Unique sizes found:', uniqueSizes);

    // Weighted counts by instanceCount to better identify the true body size
    const weightedCounts = new Map<number, number>();
    styles.forEach(s => {
      const consolidated = consolidateSize(s.fontSize);
      const prev = weightedCounts.get(consolidated) || 0;
      weightedCounts.set(consolidated, prev + (s.instanceCount || 1));
    });

    // Preferred ranges for body size detection (weighted)
    const pickTopInRange = (min: number, max: number): number | undefined => {
      const inRange = Array.from(weightedCounts.entries())
        .filter(([size]) => size >= min && size <= max)
        .sort((a, b) => b[1] - a[1]);
      return inRange[0]?.[0];
    };

    // 1) Prefer 15–20px; 2) fallback to 13–22px; 3) fallback to closest to 16 among uniqueSizes ≥14; 4) default 16
    let bodyTextSize = pickTopInRange(15, 20)
      || pickTopInRange(13, 22)
      || uniqueSizes.filter(s => s >= 14).sort((a, b) => Math.abs(a - 16) - Math.abs(b - 16))[0]
      || 16;

    console.log('[ScanResultsScreen] 📍 Identified body text size (weighted):', bodyTextSize);

    // Separate sizes into body text and headings
    const bodySizes = uniqueSizes.filter(s => s <= 20).sort((a, b) => b - a);
    const headingSizes = uniqueSizes.filter(s => s > 20).sort((a, b) => b - a);

    return { bodyTextSize, bodySizes, headingSizes, uniqueSizes };
  };

  // HELPER: Map heading size using Perfect Fourth scale (1.333) from base
  const mapHeadingByScale = (size: number, baseSize: number, systemOptions: string[]): string | null => {
    const PERFECT_FOURTH = 1.333;
    const ratio = size / baseSize;
    
    console.log(`[ScanResultsScreen] 🎵 Scale check: ${size}px / ${baseSize}px = ${ratio.toFixed(2)}`);
    
    // H6 ≈ 1.0-1.2x base (18-20px from 16px)
    if (ratio >= 1.0 && ratio < 1.25) {
      if (systemOptions.includes('H6')) return 'H6';
    }
    // H5 ≈ 1.2-1.4x base (20-24px from 16px)
    if (ratio >= 1.2 && ratio < 1.5) {
      if (systemOptions.includes('H5')) return 'H5';
    }
    // H4 ≈ 1.4-1.8x base (24-28px from 16px)
    if (ratio >= 1.4 && ratio < 2.0) {
      if (systemOptions.includes('H4')) return 'H4';
    }
    // H3 ≈ 1.8-2.4x base (28-40px from 16px)
    if (ratio >= 1.8 && ratio < 2.6) {
      if (systemOptions.includes('H3')) return 'H3';
    }
    // H2 ≈ 2.4-3.5x base (40-56px from 16px)
    if (ratio >= 2.4 && ratio < 3.8) {
      if (systemOptions.includes('H2')) return 'H2';
    }
    // H1/Display ≈ 3.5x+ base (56px+ from 16px)
    if (ratio >= 3.5) {
      if (systemOptions.includes('Display')) return 'Display';
      if (systemOptions.includes('H0')) return 'H0';
      if (systemOptions.includes('H1')) return 'H1';
    }
    // H1 ≈ 2.8-4x base (alternative range)
    if (ratio >= 2.8 && ratio < 5) {
      if (systemOptions.includes('H1')) return 'H1';
    }
    
    return null;
  };

  // NEW: Smart adaptive mapping function
  const mapStylesToSystem = useCallback((styles: DetectedTextStyle[], systemName: string): FoundStyleData[] => {
    const systemOptions = getSystemStyleOptions(systemName);
    
    // Small helper to pick the first available label from a list
    const pickFirstAvailable = (candidates: string[]): string | null => {
      for (const c of candidates) if (systemOptions.includes(c)) return c;
      return null;
    };
    
    // Analyze the typography hierarchy
    const { bodyTextSize, bodySizes, headingSizes } = analyzeTypographyHierarchy(styles);
    
    // Consolidate sizes and group styles
    const consolidatedStyles = styles.map(style => ({
      ...style,
      consolidatedSize: consolidateSize(style.fontSize)
    }));
    
    return consolidatedStyles
      .slice()
      .sort((a, b) => b.consolidatedSize - a.consolidatedSize)
      .map(style => {
        let suggestedMapping = "None";
        let matchMethod = "none";
        
        // 1. TRY FUZZY NAME MATCHING FIRST (if style has a name) - duplicates allowed
        if (style.nodeName && style.nodeName.trim() !== '') {
          const fuzzyMatch = fuzzyMatchStyleName(style.nodeName, systemOptions);
          if (fuzzyMatch) {
            suggestedMapping = fuzzyMatch;
            matchMethod = "name";
            console.log(`[ScanResultsScreen] 🎯 Name match: "${style.nodeName}" → "${suggestedMapping}"`);
          }
        }
        
        // 2. SMART SIZE-BASED MAPPING (duplicates allowed, never default to None)
        if (suggestedMapping === "None") {
          const size = style.consolidatedSize;
          
          // A) HEADINGS: Use Perfect Fourth scale from body text
          if (size > 20) {
            const scaleMatch = mapHeadingByScale(size, bodyTextSize, systemOptions);
            if (scaleMatch) {
              suggestedMapping = scaleMatch;
              matchMethod = "scale";
              console.log(`[ScanResultsScreen] 🎵 Scale match: ${size}px → "${suggestedMapping}"`);
            }
          }
          
          // B) BODY TEXT: Relative hierarchy based on actual sizes found
          if (suggestedMapping === "None" && size <= 20) {
            const delta = size - bodyTextSize;

            // Within ±1px of base → Text Main
            if (Math.abs(delta) <= 1) {
              suggestedMapping = pickFirstAvailable(['Text Main']) || suggestedMapping;
            }
            // Slightly larger (up to 4px and ≤20) → Text Large (fallback Text Main)
            else if (delta > 1 && size <= 20) {
              suggestedMapping = pickFirstAvailable(['Text Large', 'Text Main']) || suggestedMapping;
            }
            // Smaller than base
            else if (delta < -1) {
              // Very small → Tiny/Micro
              if (size <= 12) {
                suggestedMapping = pickFirstAvailable(['Text Tiny', 'Micro', 'Text Small', 'Text Main']) || suggestedMapping;
              } else {
                suggestedMapping = pickFirstAvailable(['Text Small', 'Text Tiny', 'Micro', 'Text Main']) || suggestedMapping;
              }
            }

            if (suggestedMapping !== "None") {
              matchMethod = "relative";
              console.log(`[ScanResultsScreen] 📍 Relative match: ${size}px (Δ ${delta.toFixed(1)} from base ${bodyTextSize}) → "${suggestedMapping}"`);
            }
          }
        }
        
        // Final fallback: never leave as None
        if (suggestedMapping === "None") {
          if (style.consolidatedSize <= 20) {
            suggestedMapping = pickFirstAvailable(['Text Main', 'Text Small', 'Text Large', 'Text Tiny', 'Micro']) || 'Text Main';
          } else {
            suggestedMapping = pickFirstAvailable(['H3', 'H4', 'H2', 'H1', 'Display', 'H0']) || 'H3';
          }
          matchMethod = matchMethod === 'none' ? 'fallback' : matchMethod;
        }

        return {
          ...style,
          sizeDisplay: `${style.fontSize}px`,
          styleName: style.nodeName && style.nodeName !== "No Style" ? style.nodeName : null,
          isOpen: false,
          mappedSystemStyle: suggestedMapping
        };
      });
  }, [getSystemStyleOptions, fuzzyMatchStyleName]);
  
  // NEW: Map scanned styles when they arrive
  useEffect(() => {
    if (initialDetectedStyles.length === 0) return;
    
    console.log('[ScanResultsScreen] 📊 Mapping scanned styles to system:', selectedSystem);
    const mappedStyles = mapStylesToSystem(initialDetectedStyles, selectedSystem);
    setFoundStylesData(mappedStyles);
    
  }, [initialDetectedStyles, mapStylesToSystem, selectedSystem]);
  
  // NEW: Re-mapping effect - run when selectedSystem changes
  useEffect(() => {
    if (foundStylesData.length === 0) return;
    
    console.log('[ScanResultsScreen] Re-mapping styles to system:', selectedSystem);
    
    // Convert back to DetectedTextStyle format for re-mapping
    const baseStyles: DetectedTextStyle[] = foundStylesData.map(style => ({
      id: style.id,
      fontFamily: style.fontFamily,
      fontStyle: style.fontStyle,
      fontSize: style.fontSize,
      lineHeight: style.lineHeight,
      letterSpacing: style.letterSpacing,
      textCase: style.textCase,
      instanceCount: style.instanceCount,
      nodeName: style.nodeName,
      mappedSystemStyle: style.mappedSystemStyle
    }));
    
    // Re-map to new system
    const remappedStyles = mapStylesToSystem(baseStyles, selectedSystem);
    setFoundStylesData(remappedStyles);
    
  }, [selectedSystem, mapStylesToSystem]); // foundStylesData intentionally NOT in deps to avoid loops

  // NEW: Listener for scan results
  useEffect(() => {
    const handleFrameScanResult = on('FRAME_SCAN_RESULT', (data: { success: boolean, detectedStyles: DetectedTextStyle[], message?: string, primaryScannedBaseSize?: number, primaryScannedFontFamily?: string, primaryScannedFontStyle?: string }) => {
      console.log('[ScanResultsScreen] Received FRAME_SCAN_RESULT:', data);
      setIsScanning(false);
      if (data.success && data.detectedStyles) {
        onScanComplete(data);
      } else {
        // Optionally, handle scan failure (e.g., show a toast message)
        console.error("Frame scan failed or no text styles found:", data.message);
      }
    });

    return () => {
      handleFrameScanResult(); 
    }
  }, [onScanComplete]);

  // NEW: Listener for AUTO_MATCH_RESULTS
  useEffect(() => {
    const handleAutoMatchResults = on('AUTO_MATCH_RESULTS', (data: AutoMatchResultsEvent) => {
      console.log('[ScanResultsScreen] Received AUTO_MATCH_RESULTS:', data);
      setIsAutoMatching(false);
      if (data.success && data.updatedStyles) {
        // Update foundStylesData with the new mappings
        // It's important that the structure of data.updatedStyles matches FoundStyleData
        // or can be mapped to it.
        setFoundStylesData(data.updatedStyles.slice().sort((a, b) => b.fontSize - a.fontSize)); 
      } else {
        alert(data.message || "Auto-matching failed. Please try again.");
      }
    });

    return () => {
      handleAutoMatchResults(); // Cleanup listener
    };
  }, []); // Empty dependency array, runs once on mount

  // NEW: Listener for APPLY_MATCHES_COMPLETE for navigation
  useEffect(() => {
    const handleApplyMatchesComplete = on('APPLY_MATCHES_COMPLETE', (data: { 
      success: boolean, 
      nodesChanged: number,
      estimatedRatio?: number, // ADDED: Expect ratio here
      baseSizeInPx?: number,
      largeSizeInPx?: number,
      primaryScannedFontFamily?: string,
      primaryScannedFontStyle?: string,
      detectedNamingConvention?: string // ADDED: Expect detected naming convention
    }) => {
      console.log('[ScanResultsScreen] Received APPLY_MATCHES_COMPLETE:', data);
      setIsApplyingMatches(false); // Clear loading state
      if (data.success) {
        if (onApplyCompleteAndNavigating) { 
          onApplyCompleteAndNavigating({
            estimatedRatio: data.estimatedRatio,
            baseSizeInPx: data.baseSizeInPx,
            largeSizeInPx: data.largeSizeInPx,
            primaryScannedFontFamily: data.primaryScannedFontFamily,
            primaryScannedFontStyle: data.primaryScannedFontStyle,
            detectedNamingConvention: data.detectedNamingConvention // ADDED: Pass detected naming convention
          });
        }
        setCurrentView('main'); // Navigate to main UI
      } else {
        // Handle failure if necessary, though main.ts currently always sends success: true
        alert("There was an issue applying the matches.");
      }
    });

    return () => {
      handleApplyMatchesComplete(); // Cleanup listener
    };
  }, [setCurrentView, onApplyCompleteAndNavigating]); // RE-ADD onApplyCompleteAndNavigating to dependencies

  return (
    <Fragment>
      <div class="main-content">
        {/* Fixed Header */}
        <div class="header-tabs-section">
          <div class="tab-row">
            <div class="header-title-group">
              {/* ADDED Back Button */}
              <button 
                className="ghost-button"
                onClick={handleBack} 
                aria-label="Back to landing screen"
              >
                <Icon name="return-24" size={24} />
              </button>
              {/* MODIFIED Title */}
              <span class="section-title" style={{ fontWeight: "var(--font-weight-strong)" }}>Scan & match styles</span>
            </div>
          </div>
        </div>

        {/* Section 1: Select */}
        <div class="section-header" style={{ 
          cursor: 'default',
          display: 'flex',
          alignItems: 'center', 
          justifyContent: 'flex-start',
          gap: 'var(--sizing-default-spacers-spacer-2)',
          paddingLeft: 'var(--sizing-default-spacers-spacer-3)',
          paddingRight: 'var(--sizing-default-spacers-spacer-3)'
        }}>
          <div class="section-header-titles-container" style={{ flexGrow: 1 }}>
            <span class="section-title">Select</span>
          </div>
          <div class="custom-dropdown-container header-section-dropdown-container" style={{
            width: '180px', // Consistent fixed width
            flexShrink: 0 // Prevent shrinking
          }} ref={systemDropdownRef}>
            <button
              className="input dropdown-trigger-button"
              onClick={(e) => {
                e.stopPropagation();
                setIsSystemDropdownOpen(!isSystemDropdownOpen);
              }}
              aria-label="Select naming system"
            >
                <span className="dropdown-trigger-label">
                  {selectedSystem}
                  {isAutoDetected && (
                    <span style={{ 
                      fontSize: 'var(--ui-font-size-xsmall)', 
                      color: 'var(--text-inactive)', 
                      marginLeft: 'var(--sizing-default-spacers-spacer-1)' 
                    }}>
                      (auto-detected)
                    </span>
                  )}
                </span>
              </button>
              {isSystemDropdownOpen && (
                <div
                  className="dropdown-list dropdown-list--opens-down"
                  style={{
                    maxHeight: '240px',
                    overflowY: 'auto'
                  }}
                  onMouseDown={(e) => e.preventDefault()}
                >
                  <div className="dropdown-items-container">
                    {namingConventionOptions.map(option => (
                      <button
                        key={option}
                        className={`dropdown-item ${selectedSystem === option ? 'selected' : ''}`}
                        onMouseDown={() => {
                          handlePresetSelection(option);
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

        {foundStylesData.length > 0 ? (
          <Fragment>
            <div class="section-header" style={{ cursor: 'default' }}>
              <div class="section-header-titles-container">
                <span class="section-title">Results</span>
              </div>
            </div>
            <div ref={dropdownsContainerRef} class="scan-results-list">
              {foundStylesData.map((item) => (
                <div 
                  key={item.id} 
                  class="section-header" 
                  style={{ 
                    height: 'var(--size-row-height)', 
                    paddingTop: 'var(--sizing-default-spacers-spacer-1)', 
                    paddingBottom: 'var(--sizing-default-spacers-spacer-1)', 
                    boxSizing: 'border-box', 
                    cursor: 'default', 
                    paddingLeft: 'var(--sizing-default-spacers-spacer-3)', // Added Left Padding for consistency with API row
                    paddingRight: 'var(--sizing-default-spacers-spacer-3)',
                    display: 'flex', // Explicitly ensure flex
                    alignItems: 'center', // Explicitly ensure vertical centering
                    justifyContent: 'flex-start', // Override space-between from class to use gap
                    gap: 'var(--sizing-default-spacers-spacer-2)' // Consistent gap
                  }}
                  onMouseEnter={() => handleMouseEnter(item.id)}
                  onMouseLeave={handleMouseLeave}
                >
                  <div class="result-text-wrap" style={{ display: 'flex', alignItems: 'center', flexGrow: 1 /*, gap removed, using parent gap now */ }}>
                    <span class="section-title" style={{ fontWeight: 'var(--ui-font-weight-regular)', marginRight: 'var(--sizing-default-spacers-spacer-2)' }}>
                      {item.sizeDisplay}
                    </span>
                    <span style={{ 
                      fontSize: 'var(--ui-font-size-xsmall)', 
                      color: 'var(--text-inactive)',
                      maxWidth: '140px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}>
                      {item.nodeName && `${item.nodeName} `}{item.instanceCount} instances
                    </span>
                  </div>
                  <div 
                    class="custom-dropdown-container header-section-dropdown-container" 
                    style={{
                      width: '180px', // Consistent fixed width
                      flexShrink: 0 // Prevent shrinking
                    }}
                  >
                    <button
                      className="input dropdown-trigger-button"
                      onClick={(e) => { e.stopPropagation(); toggleDropdown(e, item.id); }}
                    >
                      <span class="dropdown-trigger-label">{item.mappedSystemStyle}</span>
                    </button>
                    {/* Dropdown list is now rendered at the top level */}
                  </div>
                </div>
              ))}
            </div>
          </Fragment>
        ) : (
          <div class="section-header" style={{ cursor: 'default' }}>
            <div class="section-header-titles-container">
              <span class="section-title" style={{ color: 'var(--text-secondary)', fontWeight: 'var(--ui-font-weight-regular)' }}>
                Select a frame and click 'Scan' to begin.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* MODIFIED Footer with expandable API Key input */}
      <div class="footer-fixed">
        <div class="footer-row footer-top-row"> {/* This row is flex-column by default */}
          <div class="footer-button-group"> {/* This group handles button layout (row for children) */}
            <button 
              class="button button-primary" 
              onClick={handleScanFrame}
              disabled={isScanning || isApplyingMatches || isAutoMatching}
              style={{ flexGrow: 1 }}
            >
              {isScanning ? <Icon name="loading-small-24" size={24} className="loading-svg" /> : "Scan"}
            </button>
            <button 
              class="button button-primary" 
              onClick={handleApplyMatches} 
              disabled={
                isApplyingMatches || 
                isAutoMatching || 
                isScanning || 
                foundStylesData.length === 0 || 
                !foundStylesData.some(style => style.mappedSystemStyle !== "None") // Disable if no selections made
              }
              style={{ flexGrow: 1 }}
            >
              {isApplyingMatches ? <Icon name="loading-small-24" size={24} className="loading-svg" /> : "Apply matches"}
            </button>
          </div>
        </div>
        {/* Footer Bottom Row - SIMPLIFIED to only be the modal trigger button */}
        <div className="footer-row footer-bottom-row">
          <button 
              className="button-secondary-new with-icon" 
              onClick={handleAutoMatch}
              disabled={isAutoMatching || isScanning || foundStylesData.length === 0} 
            >
              {isAutoMatching ? <Icon name="loading-small-24" size={24} className="loading-svg" /> : <Icon name="ai-small-24" size={24} />}
              Auto match
            </button>
          <div style={{ flexGrow: 1 }}></div> 
          <button className="button-secondary-new with-icon" onClick={toggleApiKeyModal}> 
            <Icon name="key-small-24" size={24} /> 
                            API key
          </button>
        </div>
      </div>

      {/* API Key Modal (conditionally rendered) */}
      {isApiKeyModalOpen && (
        <div className="modal-overlay" onClick={toggleApiKeyModal}> 
          <div className="modal-content" onClick={(e) => e.stopPropagation()}> 
            {/* Modal Header */}
            <div className="modal-header-row" style={{ display: 'flex', alignItems: 'center', paddingBottom: 'var(--sizing-default-spacers-spacer-2)' }}>
              <span className="section-title" style={{ flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Enter API key</span>
                              <button className="icon-button" onClick={toggleApiKeyModal} aria-label="Close API key modal" style={{ marginLeft: 'auto' }}>
                <Icon name="close-24" size={24} /> 
              </button>
            </div>

            {/* Modal Input Row */}
            <div className="control-row" style={{ marginBottom: 'var(--sizing-default-spacers-spacer-3)' }}>
              <div style={{ width: '100%' }}> 
                <input 
                  type="text" 
                  className="input input-api-key-style" 
                  value={footerApiKey}
                  onInput={(e: any) => setFooterApiKey(e.currentTarget.value)}
                  placeholder="sk-f1ct10nAlOp3nAIk3yxxxxxxxxxxxxxxxxxx"
                  style={{ width: '100%' }} 
                />
              </div>
            </div>

            {/* Modal CTA Buttons */}
            <div className="footer-button-group">
              <button className="button button-secondary" onClick={toggleApiKeyModal}>
                Cancel
              </button>
              <button className="button button-secondary" onClick={handleClearApiKey}>
                Clear
              </button>
              <button className="button button-primary" onClick={handleApplyApiKeyInModal}>
                Apply key
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- NEW: Render dropdown list at top level --- */}
      {foundStylesData.some(s => s.isOpen) && dropdownPosition && (() => {
        const activeItem = foundStylesData.find(s => s.isOpen);
        if (!activeItem) return null;

        return (
          <div
            ref={dropdownListRef}
            className="dropdown-list"
            style={{
              position: 'fixed',
              top: dropdownPosition.top !== undefined ? `${dropdownPosition.top}px` : 'auto',
              bottom: dropdownPosition.bottom !== undefined ? `${dropdownPosition.bottom}px` : 'auto',
              left: dropdownPosition.left !== undefined ? `${dropdownPosition.left}px` : 'auto',
              width: dropdownPosition.width !== undefined ? `${dropdownPosition.width}px` : 'auto',
              maxHeight: '240px', // 8 items * 30px
              overflowY: 'auto',
              zIndex: 1000,
            }}
            onMouseDown={(e) => e.preventDefault()}
          >
            <div className="dropdown-items-container">
              {getSystemStyleOptions(selectedSystem).map((option: string) => (
                <button
                  key={option}
                  className={`dropdown-item ${activeItem.mappedSystemStyle === option ? 'selected' : ''}`}
                  onMouseDown={() => selectStyle(activeItem.id, option)}
                >
                  <span className="dropdown-item-text-content">{option}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })()}
    </Fragment>
  );
}