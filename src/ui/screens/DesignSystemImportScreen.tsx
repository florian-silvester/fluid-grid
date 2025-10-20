import { h, Fragment } from "preact";
import { useState, useEffect, useRef, useCallback } from "preact/hooks";
import { TargetedEvent } from 'preact/compat';
import { on } from '@create-figma-plugin/utilities';
import { Icon } from "../components/Icon";
import { getConventionName } from "../naming-conventions";
import { TYPOGRAPHY_SCALE_ORDER, STYLE_KEYS } from "../../core/constants";
import { 
  detectDesignSystem, 
  getSystemStyleOptions, 
  groupStylesBySystem,
  FigmaTextStyle,
  StyleWithMatching 
} from "../../design-systems";

interface DesignSystemImportScreenProps {
  setCurrentView: (view: 'landing' | 'main' | 'scanResults' | 'textInput' | 'textStyleAssignment' | 'designSystemImport') => void;
  emit: (eventName: string, payload?: any) => void;
  namingConventionOptions: string[];
  apiKeyFromStorage?: string | null; // ADDED: Prop to receive API key from parent
  onApplyCompleteAndNavigating?: (data: { 
    estimatedRatio?: number; 
    baseSizeInPx?: number; 
    largeSizeInPx?: number; 
    primaryScannedFontFamily?: string;
    primaryScannedFontStyle?: string;
    detectedNamingConvention?: string;
  }) => void;
}

// Interfaces moved to design-systems/base.ts

const systemStyleKeys = TYPOGRAPHY_SCALE_ORDER.ALL_STYLES;

// Detection moved to design-systems module

// Special grouping for Relume - merge weight variations
const groupRelumeStyles = (styles: FigmaTextStyle[]): StyleWithMatching[] => {
  const result: StyleWithMatching[] = [];
  const processedSizes = new Set<string>();
  
  console.log('[DesignSystemImportScreen] Relume grouping - input styles:', styles.map(s => s.name));
  
  // Process headings - handle both "Heading/H1" AND standalone "H1" patterns
  styles.forEach(style => {
    const styleName = style.name;
    
    // Pattern 1: Heading/H1, Heading/H2, etc. (existing Relume styles)
    if (/^Heading\/H[1-6]$/i.test(styleName) || /^Heading\/Tagline$/i.test(styleName)) {
      // Direct mapping for headings using naming convention
      let mappedSystemStyle = "None";
      if (/^Heading\/H1$/i.test(styleName)) mappedSystemStyle = getConventionName(STYLE_KEYS.H1, 'Relume') || "None";
      else if (/^Heading\/H2$/i.test(styleName)) mappedSystemStyle = getConventionName(STYLE_KEYS.H2, 'Relume') || "None";
      else if (/^Heading\/H3$/i.test(styleName)) mappedSystemStyle = getConventionName(STYLE_KEYS.H3, 'Relume') || "None";
      else if (/^Heading\/H4$/i.test(styleName)) mappedSystemStyle = getConventionName(STYLE_KEYS.H4, 'Relume') || "None";
      else if (/^Heading\/H5$/i.test(styleName)) mappedSystemStyle = getConventionName(STYLE_KEYS.H5, 'Relume') || "None";
      else if (/^Heading\/H6$/i.test(styleName)) mappedSystemStyle = getConventionName(STYLE_KEYS.H6, 'Relume') || "None";
      else if (/^Heading\/Tagline$/i.test(styleName)) mappedSystemStyle = "None"; // No direct mapping for tagline

      console.log(`[DesignSystemImportScreen] Processed heading (with folder): ${styleName} -> ${mappedSystemStyle}`);
      
      result.push({
        ...style,
        name: styleName.replace('Heading/', ''), // Show just "H1", "H2", etc.
        originalName: styleName, // Preserve the original Figma style name
        isOpen: false,
        mappedSystemStyle,
        group: 'Heading'
      });
    }
    // Pattern 2: Standalone H1, H2, etc. (should map to existing Heading folder styles)
    else if (/^H[1-6]$/i.test(styleName) || /^Tagline$/i.test(styleName)) {
      // Map standalone headings to the Heading folder equivalents
      let mappedSystemStyle = "None";
      if (/^H1$/i.test(styleName)) mappedSystemStyle = getConventionName(STYLE_KEYS.H1, 'Relume') || "None";
      else if (/^H2$/i.test(styleName)) mappedSystemStyle = getConventionName(STYLE_KEYS.H2, 'Relume') || "None";
      else if (/^H3$/i.test(styleName)) mappedSystemStyle = getConventionName(STYLE_KEYS.H3, 'Relume') || "None";
      else if (/^H4$/i.test(styleName)) mappedSystemStyle = getConventionName(STYLE_KEYS.H4, 'Relume') || "None";
      else if (/^H5$/i.test(styleName)) mappedSystemStyle = getConventionName(STYLE_KEYS.H5, 'Relume') || "None";
      else if (/^H6$/i.test(styleName)) mappedSystemStyle = getConventionName(STYLE_KEYS.H6, 'Relume') || "None";
      else if (/^Tagline$/i.test(styleName)) mappedSystemStyle = "None"; // No direct mapping for tagline

      console.log(`[DesignSystemImportScreen] Processed heading (standalone): ${styleName} -> ${mappedSystemStyle}`);
      
      result.push({
        ...style,
        name: styleName, // Keep original name "H1", "H2", etc.
        originalName: styleName, // Preserve the original Figma style name
        isOpen: false,
        mappedSystemStyle,
        group: 'Heading'
      });
    }
  });
  
  // Process text sizes (Large, Medium, Regular, Small, Tiny) - merge weight variations
  const textSizes = ['Large', 'Medium', 'Regular', 'Small', 'Tiny'];
  
  textSizes.forEach(sizeGroup => {
    const matchingStyles = styles.filter(style => 
      style.name.startsWith(`Text/${sizeGroup}/`)
    );
    
    console.log(`[DesignSystemImportScreen] Looking for Text/${sizeGroup}/ styles:`, matchingStyles.map(s => s.name));
    
    if (matchingStyles.length > 0 && !processedSizes.has(sizeGroup)) {
      processedSizes.add(sizeGroup);
      
      // Use the first style as representative, but change the name to just the size
      const representative = matchingStyles[0];
      
      // Map to Relume naming convention using internal keys
      let mappedSystemStyle = "None";
      if (sizeGroup === 'Large') mappedSystemStyle = getConventionName(STYLE_KEYS.TEXT_LARGE, 'Relume') || "None";
      else if (sizeGroup === 'Medium') mappedSystemStyle = "None"; // Relume doesn't have Medium
      else if (sizeGroup === 'Regular') mappedSystemStyle = getConventionName(STYLE_KEYS.TEXT_MAIN, 'Relume') || "None";
      else if (sizeGroup === 'Small') mappedSystemStyle = getConventionName(STYLE_KEYS.TEXT_SMALL, 'Relume') || "None";
      else if (sizeGroup === 'Tiny') mappedSystemStyle = getConventionName(STYLE_KEYS.MICRO, 'Relume') || "None";
      
      console.log(`[DesignSystemImportScreen] Processed text group: ${sizeGroup} -> ${mappedSystemStyle}`);
      
      result.push({
        ...representative,
        name: sizeGroup, // Show just "Large", "Medium", etc.
        originalName: representative.name, // Preserve the original Figma style name
        isOpen: false,
        mappedSystemStyle,
        group: 'Text'
      });
    }
  });
  
  console.log('[DesignSystemImportScreen] Relume grouping - final result:', result.map(r => `${r.name} -> ${r.mappedSystemStyle}`));
  
  return result;
};

// LLM-based design system detection (fallback)
const detectDesignSystemWithLLM = async (styles: FigmaTextStyle[], apiKey: string): Promise<string> => {
  if (!apiKey) {
    console.log('[DesignSystemImportScreen] No API key provided for LLM detection');
    return 'Default Naming';
  }

  const prompt = `You are a design system expert. Analyze these Figma text style names and determine which design system they most likely belong to.

Available systems:
- Relume: Uses "Heading/H1", "Heading/H2", "Heading/Tagline", "Text/Large/Light", "Text/Large/Normal", "Text/Medium/Bold", "Text/Small/Normal", "Text/Tiny/Light", etc.
- Lumos: Uses "display", "h1", "h2", "textLarge", "textMain", "textSmall", "micro", etc.
- Tailwind: Uses "text-6xl", "text-lg", "text-sm", etc.
- Material: Uses "display-large", "headline-medium", "body-small", etc.  
- Bootstrap: Uses "display-1", "h1", "lead", "small", etc.
- Chakra: Uses "6xl", "lg", "md", "sm", etc.
- Default Naming: If no clear pattern matches

Text style names:
${styles.map(s => `"${s.name}"`).join('\n')}

Respond with just the system name (one of: Relume, Lumos, Tailwind, Bootstrap, Default Naming)`;

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 50,
        temperature: 0
      })
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    const detectedSystem = data.choices[0]?.message?.content?.trim();
    
    // Validate the response
    const validSystems = ['Relume', 'Lumos', 'Tailwind', 'Bootstrap', 'Default Naming'];
    if (validSystems.includes(detectedSystem)) {
      console.log('[DesignSystemImportScreen] LLM detected system:', detectedSystem);
      return detectedSystem;
    } else {
      console.log('[DesignSystemImportScreen] LLM returned invalid system:', detectedSystem);
      return 'Default Naming';
    }
  } catch (error) {
    console.error('[DesignSystemImportScreen] LLM detection failed:', error);
    return 'Default Naming';
  }
};

// Moved to design-systems module

export function DesignSystemImportScreen({
  setCurrentView,
  emit,
  namingConventionOptions,
  apiKeyFromStorage, // ADDED: Receive API key from parent
  onApplyCompleteAndNavigating // ADDED: Receive callback from parent
}: DesignSystemImportScreenProps) {
  const [selectedSystem, setSelectedSystem] = useState<string>('Default Naming');
  const [figmaStyles, setFigmaStyles] = useState<StyleWithMatching[]>([]);
  const [isSystemDropdownOpen, setIsSystemDropdownOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
  // API key modal state (same as ScanResultsScreen)
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  const [footerApiKey, setFooterApiKey] = useState("");
  const [isAutoMatching, setIsAutoMatching] = useState(false);
  const [isApplyingMatches, setIsApplyingMatches] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [showStylesList, setShowStylesList] = useState(false); // NEW: Control visibility of styles list
  const [isAutoDetected, setIsAutoDetected] = useState(false); // NEW: Track if system was auto-detected
  
  // Dropdown state (same as ScanResultsScreen)
  const [dropdownPosition, setDropdownPosition] = useState<{ top?: number; bottom?: number; left?: number; width?: number; } | null>(null);
  const dropdownListRef = useRef<HTMLDivElement>(null);
  const activeDropdownTriggerRef = useRef<HTMLButtonElement | null>(null);
  
  const systemDropdownRef = useRef<HTMLDivElement>(null);
  const dropdownsContainerRef = useRef<HTMLDivElement>(null);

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

  // NEW: Effect to update footerApiKey when apiKeyFromStorage prop changes (same as ScanResultsScreen)
  useEffect(() => {
    if (apiKeyFromStorage) {
      setFooterApiKey(apiKeyFromStorage);
      console.log('[DesignSystemImportScreen] API key set from prop:', apiKeyFromStorage);
    }
  }, [apiKeyFromStorage]);

  // Handle outside click for matching dropdowns (same as ScanResultsScreen)
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const isDropdownOpen = figmaStyles.some(style => style.isOpen);
      if (!isDropdownOpen) return;

      if (
        dropdownListRef.current && !dropdownListRef.current.contains(event.target as Node) &&
        activeDropdownTriggerRef.current && !activeDropdownTriggerRef.current.contains(event.target as Node)
      ) {
        // Clicked outside: close all dropdowns
        setFigmaStyles(prevData => prevData.map(style => ({ ...style, isOpen: false })));
        setDropdownPosition(null);
        activeDropdownTriggerRef.current = null;
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [figmaStyles]);

  // Group styles by their Figma organization
  const groupStylesByName = (styles: FigmaTextStyle[], systemOverride?: string): StyleWithMatching[] => {
    const systemToUse = systemOverride || selectedSystem;
    
    // Special handling for Relume - merge weight variations
    if (systemToUse === 'Relume') {
      return groupRelumeStyles(styles);
    }
    
    // Group by folder structure from Figma style names
    const groups: { [key: string]: StyleWithMatching[] } = {};
    const usedSuggestions = new Set<string>(); // Track used suggestions to avoid duplicates
    
    // Sort styles by size (largest first) to give priority to larger styles for better suggestions
    const sortedStyles = [...styles].sort((a, b) => b.fontSize - a.fontSize);
    
    sortedStyles.forEach(style => {
      // Extract folder name from style name path
      // Examples: 
      // "Display" -> group: "Styles" (no folder)
      // "Desktop/Display" -> group: "Desktop"  
      // "brandtoolkit.it/Semantic/Heading 3" -> group: "brandtoolkit.it"
      let groupName = 'Styles';
      if (style.name.includes('/')) {
        const parts = style.name.split('/');
        groupName = parts[0]; // First part is the folder name
      }
      
      if (!groups[groupName]) {
        groups[groupName] = [];
      }
      
             // Auto-suggest mapping based on size ranges with smart fallbacks
       let suggestedMapping = "None";
       
       // Get all available system options (excluding "None")
       const systemOptions = getSystemStyleOptions(systemToUse).filter(opt => opt !== "None");
       
       // Define size ranges for each system style (more flexible than exact matches)
       const sizeRanges = [
         { key: STYLE_KEYS.DISPLAY, min: 96, max: 999, priority: 1 },  // 96px+ for display
         { key: STYLE_KEYS.H1, min: 64, max: 95, priority: 2 },        // 64-95px for H1
         { key: STYLE_KEYS.H2, min: 48, max: 63, priority: 3 },        // 48-63px for H2  
         { key: STYLE_KEYS.H3, min: 32, max: 47, priority: 4 },        // 32-47px for H3
         { key: STYLE_KEYS.H4, min: 24, max: 31, priority: 5 },        // 24-31px for H4
         { key: STYLE_KEYS.H5, min: 20, max: 23, priority: 6 },        // 20-23px for H5
         { key: STYLE_KEYS.H6, min: 18, max: 19, priority: 7 },        // 18-19px for H6
         { key: STYLE_KEYS.TEXT_LARGE, min: 17, max: 19, priority: 8 }, // 17-19px for Text Large
         { key: STYLE_KEYS.TEXT_MAIN, min: 15, max: 17, priority: 9 },  // 15-17px for Text Main
         { key: STYLE_KEYS.TEXT_SMALL, min: 13, max: 14, priority: 10 }, // 13-14px for Text Small
         { key: STYLE_KEYS.MICRO, min: 8, max: 12, priority: 11 }      // 8-12px for micro
       ];
       
       // Find ranges that this size fits into
       const matchingRanges = sizeRanges.filter(range => 
         style.fontSize >= range.min && style.fontSize <= range.max
       );
       
       // If we have exact range matches, pick the highest priority one
       if (matchingRanges.length > 0) {
         const bestRange = matchingRanges.sort((a, b) => a.priority - b.priority)[0];
         const conventionName = getConventionName(bestRange.key, systemToUse);
         if (conventionName && systemOptions.includes(conventionName) && !usedSuggestions.has(conventionName)) {
           suggestedMapping = conventionName;
           usedSuggestions.add(conventionName);
         }
       }
       
       // If no exact range match or it's already used, find closest available option
       if (suggestedMapping === "None") {
         let bestMatch = null;
         let smallestDifference = Infinity;
         
         for (const range of sizeRanges) {
           const conventionName = getConventionName(range.key, systemToUse);
           if (conventionName && systemOptions.includes(conventionName) && !usedSuggestions.has(conventionName)) {
             // Calculate distance to the center of the range
             const rangeCenter = (range.min + range.max) / 2;
             const sizeDifference = Math.abs(style.fontSize - rangeCenter);
             if (sizeDifference < smallestDifference) {
               smallestDifference = sizeDifference;
               bestMatch = conventionName;
             }
           }
         }
         
         if (bestMatch) {
           suggestedMapping = bestMatch;
           usedSuggestions.add(bestMatch);
         }
       }
       
       groups[groupName].push({
        ...style,
        isOpen: false,
        mappedSystemStyle: suggestedMapping,
        group: groupName
      });
    });
    
    // Flatten groups back to array, sorted by group then by size
    const result: StyleWithMatching[] = [];
    Object.keys(groups).sort().forEach(groupName => {
      const groupStyles = groups[groupName].sort((a, b) => b.fontSize - a.fontSize);
      result.push(...groupStyles);
    });
    
    return result;
  };

  // Load Figma text styles on mount
  useEffect(() => {
    console.log('[DesignSystemImportScreen] Requesting Figma text styles...');
    emit('GET_LOCAL_TEXT_STYLES');
  }, [emit]);

  // Store original styles to re-process when system changes
  const [originalStyles, setOriginalStyles] = useState<FigmaTextStyle[]>([]);

  // Listen for Figma text styles response
  useEffect(() => {
    const handleTextStylesResponse = async (data: { styles: FigmaTextStyle[] }) => {
      console.log('[DesignSystemImportScreen] Received Figma text styles:', data.styles);
      setOriginalStyles(data.styles);
      
      // Auto-detect design system (pattern-based first)
      let detectedSystem = detectDesignSystem(data.styles);
      
      // If pattern-based detection failed and we have an API key, try LLM detection
      if (detectedSystem === 'Default Naming' && footerApiKey && data.styles.length > 0) {
        console.log('[DesignSystemImportScreen] Pattern detection failed, trying LLM detection...');
        try {
          detectedSystem = await detectDesignSystemWithLLM(data.styles, footerApiKey);
        } catch (error) {
          console.log('[DesignSystemImportScreen] LLM detection failed, falling back to default');
        }
      }
      
      if (detectedSystem !== 'Default Naming') {
        console.log('[DesignSystemImportScreen] Auto-detected design system:', detectedSystem);
        setSelectedSystem(detectedSystem);
        setIsAutoDetected(true);
      }
      
      const groupedStyles = groupStylesBySystem(data.styles, detectedSystem);
      setFigmaStyles(groupedStyles);
      setIsLoading(false);
      setIsScanning(false); // Clear scanning state
    };

    const cleanup = on('LOCAL_TEXT_STYLES_RESPONSE', handleTextStylesResponse);
    return () => {
      cleanup();
    };
  }, []);

  // Re-process styles when naming convention changes
  useEffect(() => {
    if (originalStyles.length > 0) {
      const groupedStyles = groupStylesBySystem(originalStyles, selectedSystem);
      setFigmaStyles(groupedStyles);
    }
  }, [selectedSystem, originalStyles]);

  // NEW: Listener for APPLY_MATCHES_COMPLETE (same as ScanResultsScreen)
  useEffect(() => {
    const handleApplyMatchesComplete = on('APPLY_MATCHES_COMPLETE', (data: { 
      success: boolean, 
      nodesChanged: number,
      estimatedRatio?: number,
      baseSizeInPx?: number,
      largeSizeInPx?: number,
      primaryScannedFontFamily?: string,
      primaryScannedFontStyle?: string,
      detectedNamingConvention?: string
    }) => {
      console.log('[DesignSystemImportScreen] Received APPLY_MATCHES_COMPLETE:', data);
      setIsApplyingMatches(false); // Clear loading state
      if (data.success) {
        // Call the callback to populate the main UI with imported values (same as scan flow)
        if (onApplyCompleteAndNavigating) { 
          onApplyCompleteAndNavigating({
            estimatedRatio: data.estimatedRatio,
            baseSizeInPx: data.baseSizeInPx,
            largeSizeInPx: data.largeSizeInPx,
            primaryScannedFontFamily: data.primaryScannedFontFamily,
            primaryScannedFontStyle: data.primaryScannedFontStyle,
            detectedNamingConvention: data.detectedNamingConvention
          });
        }
      } else {
        alert("There was an issue importing the design system.");
      }
    });

    return () => {
      handleApplyMatchesComplete();
    };
  }, [onApplyCompleteAndNavigating]);

  const handleBack = useCallback(() => {
    setCurrentView('landing');
  }, [setCurrentView]);

  // Dropdown toggle (same as ScanResultsScreen)
  const toggleDropdown = (event: h.JSX.TargetedMouseEvent<HTMLButtonElement>, id: string) => {
    const currentlyOpen = figmaStyles.find(s => s.id === id)?.isOpen;

    setFigmaStyles(prevData => 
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
      const systemStyleOptions = getSystemStyleOptions(selectedSystem);
      
      // Improved positioning logic
      const maxDropdownHeight = 240; // Max height before scrolling (8 items * 30px)
      const estimatedHeight = Math.min(systemStyleOptions.length * 30, maxDropdownHeight);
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

  // Select style mapping (same as ScanResultsScreen)
  const selectStyle = (id: string, selectedStyle: string) => {
    setFigmaStyles(prevData =>
      prevData.map(style =>
        style.id === id ? { ...style, mappedSystemStyle: selectedStyle, isOpen: false } : style
      )
    );
    setDropdownPosition(null);
    activeDropdownTriggerRef.current = null;
  };

  // API key modal handlers (same as ScanResultsScreen)
  const toggleApiKeyModal = () => {
    setIsApiKeyModalOpen(!isApiKeyModalOpen);
  };

  const handleClearApiKey = () => setFooterApiKey("");
  
  const handleApplyApiKeyInModal = () => { 
    console.log("Saving and Applying API Key from modal:", footerApiKey);
    emit("SAVE_API_KEY", { apiKey: footerApiKey });
    toggleApiKeyModal();
  };

  const handleAutoMatch = useCallback(() => {
    if (!footerApiKey) {
      alert("Please enter your API key first using the 'API Key' button in the footer.");
      return;
    }
    console.log("Auto Match clicked for design system import");
    setIsAutoMatching(true);
    // TODO: Implement auto-matching for design system import
    // emit("AUTO_MATCH_DESIGN_SYSTEM", { apiKey: footerApiKey, figmaStyles });
  }, [footerApiKey, figmaStyles]);

  const handleScanStyles = () => {
    console.log('[DesignSystemImportScreen] Scanning for more text styles...');
    setIsScanning(true);
    setShowStylesList(true); // Show the styles list when scanning
    emit('GET_LOCAL_TEXT_STYLES');
  };

  const handlePresetSelection = (systemName: string) => {
    setSelectedSystem(systemName);
    setIsSystemDropdownOpen(false);
    setIsAutoDetected(false); // Clear auto-detected flag on manual selection

    if (systemName === 'Relume') {
      // Trigger the automated Relume workflow and show loading state
      console.log('[DesignSystemImportScreen] Relume preset selected. Triggering smart import.');
      setIsApplyingMatches(true); // Use this state to show a loading indicator
      emit('SMART_IMPORT_RELUME');
    }
  };

  const handleApplyMatches = () => {
    console.log('[DesignSystemImportScreen] Applying style mappings:', figmaStyles);
    setIsApplyingMatches(true);
    
    // Use the standard import process for other systems
    const stylesWithOriginalNames = figmaStyles.map(style => ({
      ...style,
      originalFigmaStyleName: style.originalName || style.name // Use preserved original name or fallback to current name
    }));
    
    emit('IMPORT_DESIGN_SYSTEM', {
      figmaStyles: stylesWithOriginalNames,
      targetSystem: selectedSystem
    });
  };

  // Group styles for rendering
  const groupedForRendering = figmaStyles.reduce((acc, style) => {
    const group = style.group || 'Styles';
    if (!acc[group]) acc[group] = [];
    acc[group].push(style);
    return acc;
  }, {} as { [key: string]: StyleWithMatching[] });

  return (
    <Fragment>
      <div class="main-content">
        {/* Fixed Header - EXACT same structure as ScanResultsScreen */}
        <div class="header-tabs-section">
          <div class="tab-row">
            <div class="header-title-group">
              <button 
                className="ghost-button"
                onClick={handleBack} 
                aria-label="Back to landing screen"
              >
                <Icon name="return-24" size={24} />
              </button>
              <span class="section-title" style={{ fontWeight: "var(--font-weight-strong)" }}>Design System</span>
            </div>
          </div>
        </div>

        {/* Section 1: Select */}
        <div class="section-header" style={{ cursor: 'default' }}>
          <div class="section-header-titles-container">
            <span class="section-title">Select</span>
          </div>
          <div class="custom-dropdown-container header-section-dropdown-container">
            <div ref={systemDropdownRef}>
              <button
                className="dropdown-trigger-button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsSystemDropdownOpen(!isSystemDropdownOpen);
                }}
                aria-label="Select naming system"
                style={{
                  backgroundColor: 'var(--background-default)',
                  border: 'var(--border-width-standard) solid var(--border-default)',
                  color: 'var(--text-default)'
                }}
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
        </div>

        {/* Section 2: Match - REMOVED */}

        {showStylesList && (
          isLoading ? (
            <div class="section-header" style={{ cursor: 'default', paddingBottom: 'var(--sizing-default-spacers-spacer-2)' }}>
              <div class="section-header-titles-container">
                <span class="section-title" style={{ color: 'var(--text-secondary)', fontWeight: 'var(--ui-font-weight-regular)' }}>
                  Loading text styles...
                </span>
              </div>
            </div>
          ) : figmaStyles.length === 0 ? (
            <div class="section-header" style={{ cursor: 'default', paddingBottom: 'var(--sizing-default-spacers-spacer-2)' }}>
              <div class="section-header-titles-container">
                <span class="section-title" style={{ color: 'var(--text-secondary)', fontWeight: 'var(--ui-font-weight-regular)' }}>
                  No text styles found in this file.
                </span>
              </div>
            </div>
          ) : (
            <div ref={dropdownsContainerRef} class="scan-results-list design-system-styles-list" style={{ paddingBottom: 'var(--sizing-default-spacers-spacer-2)' }}>
              {Object.keys(groupedForRendering).sort().map(groupName => (
                <Fragment key={groupName}>
                  {/* Group Header */}
                  <div class="section-header design-system-group-header" style={{ 
                    cursor: 'default', 
                    borderTop: '1px solid var(--border-default)',
                    paddingBottom: groupedForRendering[groupName].length === 0 ? 'var(--sizing-default-spacers-spacer-2)' : '0'
                  }}>
                    <div class="section-header-titles-container">
                      <span class="section-title">
                        {groupName}
                      </span>
                    </div>
                  </div>
                
                                 {/* Group Styles */}
                 {groupedForRendering[groupName].map((style, index) => (
                   <div 
                     key={style.id} 
                     class="section-header design-system-style-row" 
                     style={{ 
                       height: 'var(--size-row-height)', 
                       paddingTop: 'var(--sizing-default-spacers-spacer-1)', 
                       paddingBottom: index === groupedForRendering[groupName].length - 1 ? 'var(--sizing-default-spacers-spacer-2)' : 'var(--sizing-default-spacers-spacer-1)', 
                       boxSizing: 'border-box', 
                       cursor: 'default', 
                       paddingLeft: 'var(--sizing-default-spacers-spacer-3)',
                       paddingRight: 'var(--sizing-default-spacers-spacer-3)',
                       display: 'flex',
                       alignItems: 'center',
                       justifyContent: 'flex-start',
                       gap: 'var(--sizing-default-spacers-spacer-2)'
                     }}
                   >
                     <div class="result-text-wrap" style={{ display: 'flex', alignItems: 'center', flexGrow: 1 }}>
                       <span class="section-title" style={{ fontWeight: 'var(--ui-font-weight-regular)', marginRight: 'var(--sizing-default-spacers-spacer-2)' }}>
                         {style.name.includes('/') ? style.name.split('/').slice(1).join('/') : style.name} {/* Remove folder, keep rest of path */}
                       </span>
                       <span style={{ fontSize: 'var(--ui-font-size-xsmall)', color: 'var(--text-inactive)' }}>
                         {style.fontSize}px {/* Size as small tag */}
                       </span>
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
                         onClick={(e) => { e.stopPropagation(); toggleDropdown(e, style.id); }}
                       >
                         <span class="dropdown-trigger-label">{style.mappedSystemStyle}</span>
                       </button>
                     </div>
                   </div>
                 ))}
              </Fragment>
            ))}
          </div>
          )
        )}
      </div>

      {/* Footer - EXACT same structure as ScanResultsScreen */}
      <div class="footer-fixed">
        <div class="footer-row footer-top-row">
          <div class="footer-button-group">
            <button 
              class="button button-primary" 
              onClick={handleScanStyles}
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
                figmaStyles.length === 0 || 
                !figmaStyles.some(style => style.mappedSystemStyle !== "None")
              }
              style={{ flexGrow: 1 }}
            >
              {isApplyingMatches ? <Icon name="loading-small-24" size={24} className="loading-svg" /> : "Apply matches"}
            </button>
          </div>
        </div>
        <div className="footer-row footer-bottom-row">
          <button 
              className="button-secondary-new with-icon" 
              onClick={handleAutoMatch}
              disabled={true} 
              title="Auto match coming soon - improved manual suggestions available"
            >
              <Icon name="ai-small-24" size={24} />
              Auto match
            </button>
          <div style={{ flexGrow: 1 }}></div> 
          <button className="button-secondary-new with-icon" onClick={toggleApiKeyModal}> 
            <Icon name="key-small-24" size={24} /> 
            API key
          </button>
        </div>
      </div>

      {/* API Key Modal (same as ScanResultsScreen) */}
      {isApiKeyModalOpen && (
        <div className="modal-overlay" onClick={toggleApiKeyModal}> 
          <div className="modal-content" onClick={(e) => e.stopPropagation()}> 
            <div className="modal-header-row" style={{ display: 'flex', alignItems: 'center', paddingBottom: 'var(--sizing-default-spacers-spacer-2)' }}>
              <span className="section-title" style={{ flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Enter API key</span>
              <button className="icon-button" onClick={toggleApiKeyModal} aria-label="Close API key modal" style={{ marginLeft: 'auto' }}>
                <Icon name="close-24" size={24} /> 
              </button>
            </div>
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

      {/* Dropdown list rendered at top level (same as ScanResultsScreen) */}
      {figmaStyles.some(s => s.isOpen) && dropdownPosition && (() => {
        const activeItem = figmaStyles.find(s => s.isOpen);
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