// ui.ts - Typography Scale Generator
import { h, render, Fragment, RefObject } from "preact";
import { useState, useEffect, useCallback, useMemo, useRef } from "preact/hooks";
import { emit, on } from "@create-figma-plugin/utilities";
import { TargetedEvent } from 'preact/compat'; // ADDED for event types

// import "./ui/ui.css"; // Removed direct CSS import
import { embeddedStyles } from "./generated-styles"; // Import embedded styles
import { iconSvgs } from "./generated-icons"; // Import generated icons
import { Icon } from "./components/Icon"; // IMPORT Icon component
import { SegmentedInput } from "./components/SegmentedInput"; // IMPORT SegmentedInput
import { LandingScreen } from "./screens/LandingScreen"; // <<< ADDED: Import LandingScreen
import { ScanResultsScreen } from "./screens/ScanResultsScreen"; // <<< ADDED: Import ScanResultsScreen - Removed FoundStyleData import as it's not directly used here
import { TextInputScreen } from "./screens/TextInputScreen"; // <<< ADDED: New screen
import { TextStyleAssignmentScreen } from "./screens/TextStyleAssignmentScreen"; // <<< ADDED: New screen
import { DesignSystemImportScreen } from "./screens/DesignSystemImportScreen"; // <<< ADDED: New screen
import { RangeSlider } from "./components/RangeSlider"; // <<< ADDED: New range slider component
import { CustomSingleSlider } from "./components/CustomSingleSlider"; // <<< ADDED: New single slider component
import { BaseSizeControlSection } from "./components/BaseSizeControlSection"; // ADDED IMPORT
import { ScaleRatioControlSection } from "./components/ScaleRatioControlSection"; // ADDED IMPORT
import { LineHeightControlSection } from "./components/LineHeightControlSection"; // ADDED IMPORT
import { LetterSpacingControlSection } from "./components/LetterSpacingControlSection"; // ADDED IMPORT
import { StylesGridSection } from "./components/StylesGridSection"; // <<< ADDED IMPORT FOR NEW COMPONENT
import { FontControlSection } from "./components/FontControlSection"; // <<< ADDED IMPORT
import { FooterSection } from "./components/FooterSection"; // <<< ADDED IMPORT
import { HeaderTabsSection } from "./components/HeaderTabsSection"; // <<< ADDED IMPORT
import { useClickOutside } from "./hooks/useClickOutside"; // <<< IMPORT CUSTOM HOOK
import { calculateInitialManualSizes, getDisplayUIName } from "./ui-utils"; // <<< IMPORT UTILS
import { useFontState } from "./hooks/useFontState"; // <<< IMPORT CUSTOM HOOK
import { useTypographyState } from "./hooks/useTypographyState"; // <<< IMPORT NEW HOOK
import { calculateStyles } from "./logic/typography-calculator"; // <<< IMPORT NEW CALCULATOR
import { GeneratorScreen } from "./screens/GeneratorScreen"; // <<< IMPORT NEW SCREEN
import { SmartMatchResultsScreen } from "./screens/SmartMatchResultsScreen"; // <<< ADDED: New screen
import { WeightMappingScreen } from "./screens/WeightMappingScreen"; // <<< ADDED: New weight mapping screen
import { VariableMappingScreen } from "./screens/VariableMappingScreen"; // <<< ADDED: New variable mapping screen
import { UnifiedUpdateScreen } from "./screens/UnifiedUpdateScreen"; // <<< ADDED: New unified update screen
import { LibraryScreen, PresetData } from "./screens/LibraryScreen"; // <<< ADDED: New library screen
import { LlmStructuredContent } from "../api/llm-prompts";
import { useAppStore } from "./store/appStore";
import { genericArticleContent } from "../services/placeholder-data";
import { getConventionName } from "./naming-conventions";


import {
  CalculateStylesRequest,
  CreateStylesRequest,
  CreatePreviewRequest,
  CreateWaterfallRequest, // Added
  CreateFluidGridCompactPreviewRequest, // Renamed from CreateTypeToolPreviewRequest
  FontInfo,
  InitialFontsMessage,
  StylesForFamilyMessage,
  TypographyStyle,
  TypographySystem,
  UpdatePreviewRequest,
  PreviewLayoutType, // Ensure this is imported if the local alias is removed
  DetectedTextStyle, 
  AvailableFontsListUpdateEvent, // <<< ADDED IMPORT
  ProcessUnformattedTextResponseEvent, // <<< ADDED IMPORT
  CreatePreviewEvent,
  ProcessUnformattedTextRequestEvent
} from "../core/types"; // Corrected path back to ./types
import { TYPOGRAPHY_SCALE_POINTS } from "../core/constants"; // <<< IMPORT new constant
import { DEFAULT_TYPE_SYSTEM } from "../services/default-styles"; // <<< IMPORT DEFAULT SYSTEM
import { 
    LIGHT_MODE_BACKGROUND, 
    DARK_MODE_BACKGROUND, 
    LAYOUT_BASE_NAMES,
    STYLE_KEYS,
    TYPOGRAPHY_SCALE_ORDER
} from '../core/constants';

// DELETED local PreviewLayoutType alias to use the imported one.
// type PreviewLayoutType = "specimen" | "typeTool" | "cleanWaterfall"; 

// Define scale points outside for reuse // <<< REMOVE OLD DEFINITION
// const scalePoints = { ... };

// Define preset ratios map outside the component for clarity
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

const NAMING_CONVENTION_OPTIONS = ['Default Naming', 'Lumos', 'Tailwind', 'Bootstrap', 'Relume'];



// Main UI component
function TypographyUI() {
  // --- Inject Embedded CSS --- 
  useEffect(() => {
    const styleElement = document.createElement('style');
    styleElement.innerHTML = embeddedStyles;
    document.head.appendChild(styleElement);
    console.log('[ui.tsx] Injected embedded CSS.');

    // Optional cleanup function (might not be necessary for styles)
    return () => {
      document.head.removeChild(styleElement);
    };
  }, []); // Empty dependency array ensures this runs only once on mount

  // --- Theme Handling Effect --- 
  useEffect(() => {
    // Function to apply theme class to body
    const applyTheme = (theme: 'light' | 'dark') => {
      console.log(`[ui.tsx] Applying theme: ${theme}`);
      if (theme === 'dark') {
        document.body.classList.add('dark-theme');
      } else {
        document.body.classList.remove('dark-theme');
      }
      // REMOVE: setColorMode(theme); // Do not update the toggle state based on system preference
    };

    // Function to check and apply the current theme based on media query
    const checkAndApplyTheme = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      applyTheme(prefersDark ? 'dark' : 'light');
    };

    // Listener for messages from the plugin code
    const messageListener = (event: MessageEvent) => {
      if (!event.data.pluginMessage) return;
      // Handle CHECK_THEME request from main
      if (event.data.pluginMessage.type === 'CHECK_THEME') {
        checkAndApplyTheme();
      }
    };

    window.addEventListener('message', messageListener);

    // Listener for system theme changes
    const mediaQueryListener = (event: MediaQueryListEvent) => {
      applyTheme(event.matches ? 'dark' : 'light');
    };
    const darkModeMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    darkModeMediaQuery.addEventListener('change', mediaQueryListener);

    // Initial theme check on mount (in case main thread doesn't send CHECK_THEME fast enough)
    checkAndApplyTheme(); 

    // Cleanup listeners on unmount
    return () => {
      window.removeEventListener('message', messageListener);
      darkModeMediaQuery.removeEventListener('change', mediaQueryListener);
    };
  }, []); // Empty dependency array: run only once on mount
  // --- END Theme Handling Effect --- 

  // --- Mode State ---
  const [activeMode, setActiveMode] = useState<'desktop' | 'mobile'>('desktop');
  const [currentView, setCurrentView] = useState<'landing' | 'main' | 'scanResults' | 'textInput' | 'textStyleAssignment' | 'designSystemImport' | 'smartMatchResults' | 'library'>('landing'); // MODIFIED to add 'smartMatchResults' and 'library'

  // Track simple view history for intuitive back navigation
  useEffect(() => {
    // Push every view change except the initial mount
    useAppStore.getState().pushView(currentView);
  }, [currentView]);
  // --- Run resets when entering Scan ---
  useEffect(() => {
    const { resetOnEnterScan, addResetLog } = useAppStore.getState();
    if (currentView === 'scanResults') {
      resetOnEnterScan();
      addResetLog('[ui.tsx] currentView changed to scanResults → reset hooks invoked');
      // Future: preview.resetAll(), uiPanels.collapseAll(), scan.reset()
    }
  }, [currentView]);

  // --- NEW: Centralized Typography State ---
  const { settings, setSettings } = useTypographyState();
  const { desktop, mobile } = settings;

  // --- Basic parameters (Now Mode-Specific) --- 
  // Desktop - REMOVED
  // const [desktopBaseSize, setDesktopBaseSize] = useState(16);
  // ... (and all other desktop/mobile useState hooks are removed) ...
  // Mobile - REMOVED

  // --- Text Size Options (Min/Max - Now Mode-Specific) ---
  // Desktop - REMOVED
  // Mobile - REMOVED

  
  // --- Refs to track previous slider values (Keep using single name for now, will adapt in Step 3/4) ---
  const prevBaseSizeRef = useRef(desktop.baseSize); // Init with desktop for now
  const prevScaleRatioRef = useRef(desktop.scaleRatio);
  const prevLetterSpacingRef = useRef(desktop.letterSpacing);
  // Min/Max states are still single, keep refs as is for now
  // Duplicated parameter refs
  const prevMaxLetterSpacingRef = useRef(desktop.maxLetterSpacing);
  // const prevSizeOptionRef = useRef(sizeOption); // REMOVE THIS LINE

  // State for showing/hiding spec labels
  const [showSpecLabels, setShowSpecLabels] = useState(true);
  const [colorMode, setColorMode] = useState<"light" | "dark">("light"); // Added dark mode state

  const [previewExists, setPreviewExists] = useState(false);
  const [fineTunedStyles, setFineTunedStyles] = useState<TypographySystem>(DEFAULT_TYPE_SYSTEM); // <<< INITIALIZE WITH DEFAULT
  
  // State for style visibility
  const [styleVisibility, setStyleVisibility] = useState<{[key: string]: boolean}>({});

  // Debounce timer state
  const [debounceTimer, setDebounceTimer] = useState<number | null>(null);

  // State for waterfall sample text
  const [waterfallText, setWaterfallText] = useState(
    "abcdefghijklmnopqrstuvwxyz1234567",
  );

  // NEW: State for selected preview layout
  const [selectedLayout, setSelectedLayout] =
    useState<PreviewLayoutType>("specimenCompact"); // This should now use the imported PreviewLayoutType

  // --- NEW: State for baseline grid toggle
  const [roundingGridSize, setRoundingGridSize] = useState<number>(0); // 0=off, 2=2px, 4=4px

  // --- NEW: State for the "Select/Reset" button ---
  const [textSelectionButtonMode, setTextSelectionButtonMode] = useState<'select' | 'reset'>('select');
  // --- END NEW State ---

  // --- NEW: State for workflow context ---
  const [activeFlow, setActiveFlow] = useState<'generator' | 'structuredText' | 'frameScan' | 'designSystemImport'>('generator');
  const [structuredTextPayload, setStructuredTextPayload] = useState<LlmStructuredContent | null>(null);
  // --- END NEW State ---

  // --- NEW: State for Google Fonts toggle ---
  const [showGoogleFonts, setShowGoogleFonts] = useState(true);
  const [googleFontsList, setGoogleFontsList] = useState<string[]>([]);
  // --- END NEW State ---

  // --- NEW: State for Line Height Unit ---
  const [lineHeightUnit, setLineHeightUnit] = useState<'percent' | 'px'>('percent');
  // --- END NEW State ---

  // --- NEW: State for Footer Dropdowns ---
  const [selectedSpecimenPreset, setSelectedSpecimenPreset] = useState<string>("Specimen"); // Default to Compact
  const specimenPresetOptions: string[] = ["Specimen", "Waterfall", "Article"];
  
  const [selectedTextPreset, setSelectedTextPreset] = useState<string>("Default Text");
  const textPresetOptions = [ // Example options
    { label: "Default Text", value: "abcdefghijklmnopqrstuvwxyz1234567" },
    { label: "Alphabet (Caps)", value: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" },
    { label: "Alphabet (Mixed)", value: "Abcdefghijklmnopqrstuvwxyz" },
    { label: "Pangram 1", value: "The quick brown fox jumps over the lazy dog." },
    { label: "Pangram 2", value: "Waltz, bad nymph, for quick jigs vex." },
  ];
  // --- END NEW State for Footer Dropdowns ---

  // --- NEW: State for Scale Ratio Preset Popover ---
  const [isScaleRatioPresetListOpen, setIsScaleRatioPresetListOpen] = useState(false);
  const scaleRatioInputContainerRef = useRef<HTMLDivElement>(null); // Ref for popover positioning/outside click
  // --- END NEW State ---

  // Use the custom hook for the scale ratio preset dropdown
  useClickOutside(scaleRatioInputContainerRef, () => {
    if (isScaleRatioPresetListOpen) {
      setIsScaleRatioPresetListOpen(false);
    }
  }, isScaleRatioPresetListOpen);

  // --- NEW: State for Footer Custom Dropdowns ---
  const [isSpecimenLayoutListOpen, setIsSpecimenLayoutListOpen] = useState(false);
  const specimenLayoutDropdownContainerRef = useRef<HTMLDivElement>(null);
  // We will use selectedSpecimenPreset and specimenPresetOptions for the first footer dropdown's actual value management
  // selectedLayout will still be used internally for logic, but the UI for this dropdown will reflect selectedSpecimenPreset

  const [isTextPresetListOpen, setIsTextPresetListOpen] = useState(false); // New state for Text Preset dropdown
  const textPresetDropdownContainerRef = useRef<HTMLDivElement>(null); // New ref for Text Preset dropdown

  // --- NEW: State for Styles dropdown ---
  const [isStylesDropdownOpen, setIsStylesDropdownOpen] = useState(false);
  const [selectedStylesAction, setSelectedStylesAction] = useState<'Create Variables' | 'Update Variables'>("Create Variables");
  const stylesDropdownContainerRef = useRef<HTMLDivElement>(null);

  // --- NEW: State for Export dropdown ---
  const [isExportDropdownOpen, setIsExportDropdownOpen] = useState(false);
  const exportDropdownContainerRef = useRef<HTMLDivElement>(null);

  // --- END NEW State ---

  // --- NEW: State for Grid Font Style Dropdowns ---
  const [openGridFontStyleDropdownKey, setOpenGridFontStyleDropdownKey] = useState<string | null>(null);
  const gridDropdownsRef = useRef<HTMLDivElement>(null); // A single ref for the grid container for outside click detection
  const {
    // Primary font state
    fontFamily,
    setFontFamily,
    availableFonts,
    selectedStyle,
    setSelectedStyle,
    availableStyles,
    actualAvailableFontsList,
    pendingStyleSelection,
    setPendingStyleSelection,
    
    // Secondary font state
    secondaryFontEnabled,
    setSecondaryFontEnabled,
    secondaryFontLinked,
    setSecondaryFontLinked,
    toggleSecondaryFontLinked,
    secondaryWeightLinked,
    setSecondaryWeightLinked,
    toggleSecondaryWeightLinked,
    secondaryFontFamily,
    setSecondaryFontFamily,
    secondarySelectedStyle,
    setSecondarySelectedStyle,
    secondaryAvailableStyles,
    pendingSecondaryStyleSelection,
    setPendingSecondaryStyleSelection,
    
    // Preview functionality
    previewFontFamily,
    isPreviewMode,
    startFontPreview,
    stopFontPreview,
    commitPreviewFont,
    getEffectiveFontFamily,
    
    // Weight preview functionality
    previewWeight,
    isWeightPreviewMode,
    startWeightPreview,
    stopWeightPreview,
    commitPreviewWeight,
    getEffectiveWeight,
    
    // Secondary preview functionality
    previewSecondaryFontFamily,
    isSecondaryPreviewMode,
    startSecondaryFontPreview,
    stopSecondaryFontPreview,
    commitSecondaryPreviewFont,
    getEffectiveSecondaryFontFamily,
    
    // Secondary weight preview functionality
    previewSecondaryWeight,
    isSecondaryWeightPreviewMode,
    startSecondaryWeightPreview,
    stopSecondaryWeightPreview,
    commitSecondaryPreviewWeight,
    getEffectiveSecondaryWeight,
  } = useFontState(fineTunedStyles, setFineTunedStyles, emit);
  // --- END NEW State ---

  // --- NEW: State for Naming Convention (moved up to fix declaration order) ---
  const [namingConvention, setNamingConvention] = useState<string>('Default Naming');
  const namingConventionRef = useRef(namingConvention);
  useEffect(() => {
    namingConventionRef.current = namingConvention;
  }, [namingConvention]);
  // --- END NEW State ---

  // --- NEW: State for font source mapping (which styles use primary vs secondary font) ---
  const [styleFontSources, setStyleFontSources] = useState<{ [key: string]: 'primary' | 'secondary' }>({
    // Default mapping: headings use secondary font, text styles use primary font
    display: 'secondary',
    h1: 'secondary', 
    h2: 'secondary',
    h3: 'secondary',
    h4: 'secondary',
    h5: 'secondary',
    h6: 'secondary',
    textLarge: 'primary',
    textMain: 'primary',
    textSmall: 'primary',
    micro: 'primary',
  });

  // --- NEW: State to track manual edits for reset button detection ---
  const [hasManualGridEdits, setHasManualGridEdits] = useState(false);

  // --- END NEW State ---

  // --- NEW: State for Curve Interpolation Dropdowns ---
  const [lineHeightCurve, setLineHeightCurve] = useState<'inverse-smooth' | 'linear'>('inverse-smooth');
  const [letterSpacingCurve, setLetterSpacingCurve] = useState<'inverse-smooth' | 'linear'>('inverse-smooth');
  const [isLineHeightHeadlinesCurveOpen, setIsLineHeightHeadlinesCurveOpen] = useState(false);
  const [isLineHeightTextCurveOpen, setIsLineHeightTextCurveOpen] = useState(false);
  const [isLetterSpacingCurveOpen, setIsLetterSpacingCurveOpen] = useState(false);
  const lineHeightHeadlinesCurveRef = useRef<HTMLDivElement>(null);
  const lineHeightTextCurveRef = useRef<HTMLDivElement>(null);
  const letterSpacingCurveRef = useRef<HTMLDivElement>(null);

  // Use the custom hook for the Line Height Headlines Curve dropdown
  useClickOutside(lineHeightHeadlinesCurveRef, () => {
    if (isLineHeightHeadlinesCurveOpen) {
      setIsLineHeightHeadlinesCurveOpen(false);
    }
  }, isLineHeightHeadlinesCurveOpen);

  // Use the custom hook for the Line Height Text Curve dropdown
  useClickOutside(lineHeightTextCurveRef, () => {
    if (isLineHeightTextCurveOpen) {
      setIsLineHeightTextCurveOpen(false);
    }
  }, isLineHeightTextCurveOpen);

  // Use the custom hook for the Letter Spacing Curve dropdown
  useClickOutside(letterSpacingCurveRef, () => {
    if (isLetterSpacingCurveOpen) {
      setIsLetterSpacingCurveOpen(false);
    }
  }, isLetterSpacingCurveOpen);

  // --- NEW: State for Rounding Dropdown in Styles Header ---
  const [isRoundingDropdownOpen, setIsRoundingDropdownOpen] = useState(false);
  const roundingDropdownRef = useRef<HTMLDivElement>(null);
  // --- END NEW State ---

  // Use the custom hook for the rounding dropdown
  useClickOutside(roundingDropdownRef, () => {
    if (isRoundingDropdownOpen) {
      setIsRoundingDropdownOpen(false);
    }
  }, isRoundingDropdownOpen);

  // --- NEW: State for Base Size Preset Dropdown in Base Size Header ---
  const [isBaseSizePresetOpen, setIsBaseSizePresetOpen] = useState(false);
  const baseSizePresetDropdownRef = useRef<HTMLDivElement>(null);
  const baseSizePresetOptions = [12, 13, 14, 15, 16, 17, 18, 19, 20];
  // --- END NEW State ---

  // Use the custom hook for the base size preset dropdown
  useClickOutside(baseSizePresetDropdownRef, () => {
    if (isBaseSizePresetOpen) {
      setIsBaseSizePresetOpen(false);
    }
  }, isBaseSizePresetOpen);

  // --- NEW: State to track dragging of individual CustomSingleSliders ---
  // const [isBaseSizeSliderDragging, setIsBaseSizeSliderDragging] = useState(false); // Intentionally leaving as manually removable for now
  // const [isScaleRatioSliderDragging, setIsScaleRatioSliderDragging] = useState(false); // Intentionally leaving as manually removable for now
  // --- END NEW State ---

  // --- ADDED: State for scanned text styles from a frame ---
  const [scannedFrameTextStyles, setScannedFrameTextStyles] = useState<DetectedTextStyle[] | null>(null);
  // --- END ADDED State ---

  // --- ADDED: State for loaded API key from storage ---
  const [loadedApiKey, setLoadedApiKey] = useState<string | null>(null);
  // --- END ADDED State ---

  // --- ADDED: State for explicitly calculated target system for ScanResultsScreen ---
  const [explicitTargetSystemForScan, setExplicitTargetSystemForScan] = useState<TypographySystem | null>(null);
  // --- END ADDED State ---

  // --- ADDED: State for unformatted text flow ---
  const [unformattedTextToStyle, setUnformattedTextToStyle] = useState<string>("");
  const [unformattedTextContentType, setUnformattedTextContentType] = useState<string>(""); // ADDED: For new text input flow
  const [smartMatchResults, setSmartMatchResults] = useState<any[] | null>(null);
  // --- END ADDED State ---



  // --- NEW: State for Weight Mapping Dialog ---
  const [weightMappingDialog, setWeightMappingDialog] = useState<{
    isOpen: boolean;
    data: any;
    originalRequest: any;
  }>({
    isOpen: false,
    data: null,
    originalRequest: null
  });

  // --- NEW: State for Variable Mapping Dialog ---
  const [variableMappingDialog, setVariableMappingDialog] = useState<{
    isOpen: boolean;
    data: any;
  }>({
    isOpen: false,
    data: null,
  });
  // --- END NEW State ---

  // --- NEW: State for Unified Update Dialog ---
  const [unifiedUpdateDialog, setUnifiedUpdateDialog] = useState<{
    isOpen: boolean;
    data: any;
  }>({
    isOpen: false,
    data: null,
  });
  // --- END NEW State ---

  // --- NEW: State for saved presets ---
  const [savedPresets, setSavedPresets] = useState<PresetData[]>([]);
  // --- END NEW State ---

  // --- NEW: Preset persistence functions ---
  const PRESETS_STORAGE_KEY = 'stylegeek-saved-presets';

  const loadPresetsFromStorage = useCallback(async () => {
    try {
      console.log('[ui.tsx] 📥 LOADING presets from storage...');
      emit('LOAD_PRESETS_FROM_STORAGE');
    } catch (error) {
      console.error('[ui.tsx] ❌ Error loading presets:', error);
      // Use empty array if loading fails
      setSavedPresets([]);
    }
  }, []);

  const savePresetsToStorage = useCallback(async (presets: PresetData[]) => {
    try {
      console.log('[ui.tsx] 💾 SAVING presets to storage:', presets.length, 'presets');
      console.log('[ui.tsx] 💾 Preset names:', presets.map(p => p.name));
      emit('SAVE_PRESETS_TO_STORAGE', { presets });
    } catch (error) {
      console.error('[ui.tsx] ❌ Error saving presets:', error);
    }
  }, []);

  // Load presets when UI initializes
  useEffect(() => {
    loadPresetsFromStorage();
  }, [loadPresetsFromStorage]);

  // Listen for presets loaded from storage
  useEffect(() => {
    const handler = on('PRESETS_LOADED_FROM_STORAGE', (data: { presets: PresetData[] }) => {
      console.log('[ui.tsx] 📥 RECEIVED presets from storage:', data.presets.length);
      console.log('[ui.tsx] 📥 Preset names:', data.presets.map(p => p.name));
      setSavedPresets(data.presets);
    });
    return () => handler();
  }, []);

  // Custom setSavedPresets that also saves to storage
  const setSavedPresetsWithPersistence = useCallback((newPresets: PresetData[]) => {
    setSavedPresets(newPresets);
    savePresetsToStorage(newPresets);
  }, [savePresetsToStorage]);
  // --- END NEW: Preset persistence functions ---

  // --- NEW: Save preset function ---
  const handleSavePreset = useCallback(() => {
    console.log('[ui.tsx] 🎨 Starting preset save...');
    
    // Generate preset data immediately (don't wait for SVG)
    const id = Date.now().toString();
    const timestamp = new Date();
    
    // Create preset name based on fonts
    const primaryFontName = getEffectiveFontFamily().split(' ')[0];
    const secondaryFontName = secondaryFontEnabled && getEffectiveSecondaryFontFamily() 
      ? getEffectiveSecondaryFontFamily().split(' ')[0]
      : undefined;
    
    const presetName = secondaryFontName && secondaryFontName !== primaryFontName
      ? `${primaryFontName} + ${secondaryFontName}`
      : primaryFontName;

    // Try to capture SVG preview, but don't block saving if it fails
    emit('CAPTURE_PREVIEW_SVG');
    
    // Set up one-time listener for SVG capture response (with timeout)
    let svgTimeoutId: number;
    const svgCaptureHandler = on('PREVIEW_SVG_CAPTURED', (data: { svgData: string | null }) => {
      console.log('[ui.tsx] 🎨 SVG capture response received:', data.svgData ? 'SUCCESS' : 'FAILED');
      clearTimeout(svgTimeoutId);
      savePresetWithData(data.svgData);
      svgCaptureHandler(); // Clean up listener
    });

    // Fallback: save without preview after 2 seconds if capture fails/hangs
    svgTimeoutId = setTimeout(() => {
      console.log('[ui.tsx] 🎨 SVG capture timeout, saving without preview...');
      savePresetWithData(null);
      svgCaptureHandler(); // Clean up listener
    }, 2000);

    function savePresetWithData(svgData: string | null) {
      // Create the preset data snapshot with optional SVG preview
      const newPreset: PresetData = {
        id,
        name: presetName,
        primaryFont: getEffectiveFontFamily(),
        primaryWeight: getEffectiveWeight(),
        secondaryFont: secondaryFontEnabled ? getEffectiveSecondaryFontFamily() : undefined,
        secondaryWeight: secondaryFontEnabled ? getEffectiveSecondaryWeight() : undefined,
        createdAt: timestamp,
        svgPreview: svgData || undefined, // Include SVG preview if available
        settings: {
          typography: {
            desktop: { ...desktop },
            mobile: { ...mobile }
          },
          fonts: {
            primaryFontFamily: getEffectiveFontFamily(),
            primaryFontStyle: getEffectiveWeight(),
            secondaryFontFamily: secondaryFontEnabled ? getEffectiveSecondaryFontFamily() : undefined,
            secondaryFontStyle: secondaryFontEnabled ? getEffectiveSecondaryWeight() : undefined,
            secondaryFontEnabled
          },
          ui: {
            colorMode,
            showSpecLabels,
            namingConvention,
            lineHeightUnit,
            roundingGridSize
          }
        }
      };

      // Add to saved presets with persistence
      const updatedPresets = [newPreset, ...savedPresets];
      console.log('[ui.tsx] 💾 About to save preset:', presetName, 'with preview:', !!svgData);
      console.log('[ui.tsx] 💾 Total presets after adding:', updatedPresets.length);
      setSavedPresetsWithPersistence(updatedPresets);
      console.log('[ui.tsx] ✅ Preset saved successfully');
    }
  }, [
    savedPresets, setSavedPresetsWithPersistence, desktop, mobile, getEffectiveFontFamily, getEffectiveWeight, 
    getEffectiveSecondaryFontFamily, getEffectiveSecondaryWeight,
    secondaryFontEnabled, colorMode, showSpecLabels, namingConvention, 
    lineHeightUnit, roundingGridSize
  ]);
  // --- END NEW Save preset function ---

  // --- NEW: Load preset function ---
  const handleLoadPreset = useCallback((preset: PresetData) => {
    console.log('[ui.tsx] 🎯 Loading preset:', preset.name);
    console.log('[ui.tsx] 🎯 Preset settings:', preset.settings);
    
    // Apply typography settings first
    const newSettings = preset.settings.typography;
    setSettings(newSettings);
    
    // Apply font settings
    setFontFamily(preset.settings.fonts.primaryFontFamily);
    setSelectedStyle(preset.settings.fonts.primaryFontStyle);
    
    if (preset.settings.fonts.secondaryFontEnabled && preset.settings.fonts.secondaryFontFamily) {
      setSecondaryFontEnabled(true);
      setSecondaryFontFamily(preset.settings.fonts.secondaryFontFamily);
      setSecondarySelectedStyle(preset.settings.fonts.secondaryFontStyle || 'Regular');
    } else {
      setSecondaryFontEnabled(false);
    }
    
    // Apply UI settings
    setColorMode(preset.settings.ui.colorMode);
    setShowSpecLabels(preset.settings.ui.showSpecLabels);
    setNamingConvention(preset.settings.ui.namingConvention);
    setLineHeightUnit(preset.settings.ui.lineHeightUnit);
    setRoundingGridSize(preset.settings.ui.roundingGridSize);
    
    // Clear any existing preview to force regeneration with new settings
    setPreviewExists(false);
    
    // Reset any manual grid edits since we're loading a fresh preset
    setHasManualGridEdits(false);
    
    console.log('[ui.tsx] ✅ Preset loaded successfully - styles will be recalculated by effects');
    console.log('[ui.tsx] 🎯 Applied settings:', {
      typography: newSettings,
      fonts: preset.settings.fonts,
      ui: preset.settings.ui
    });
    
    // Note: fineTunedStyles will be automatically recalculated by the existing useEffect
    // that watches for changes in settings, fontFamily, selectedStyle, etc.
  }, [
    setSettings, setFontFamily, setSelectedStyle, setSecondaryFontEnabled, 
    setSecondaryFontFamily, setSecondarySelectedStyle, setColorMode, 
    setShowSpecLabels, setNamingConvention, setLineHeightUnit, setRoundingGridSize,
    setHasManualGridEdits
  ]);
  // --- END NEW Load preset function ---

  // --- ADDED: Callback to handle Apply Complete for navigation AND state update ---
  const handleApplyCompleteAndNavigate = useCallback((data: { 
    estimatedRatio?: number; 
    baseSizeInPx?: number; 
    largeSizeInPx?: number; 
    primaryScannedFontFamily?: string;
    primaryScannedFontStyle?: string;
    detectedNamingConvention?: string;
  }) => {
    console.log('[ui.tsx] handleApplyCompleteAndNavigate called with:', data);

    if (currentView === 'designSystemImport') {
      setActiveFlow('designSystemImport');
    } else if (currentView === 'scanResults') {
      setActiveFlow('frameScan');
    }

    let newSettings = { ...settings };
    let modeSettingsChanged = false;

    if (data.estimatedRatio) {
      newSettings[activeMode].scaleRatio = data.estimatedRatio;
      modeSettingsChanged = true;
      console.log(`[ui.tsx] Updated scale ratio for ${activeMode} mode to:`, data.estimatedRatio);
    }

    if (data.baseSizeInPx) {
      newSettings[activeMode].baseSize = data.baseSizeInPx;
      modeSettingsChanged = true;
      console.log(`[ui.tsx] Updated base size for ${activeMode} mode to:`, data.baseSizeInPx);
    }

    // This part is a bit tricky. We have two size sliders now.
    // Let's assume for now that the single `largeSizeInPx` will update the 'maxSize' of the text size controls.
    if (data.largeSizeInPx) {
      newSettings[activeMode].maxSize = data.largeSizeInPx;
      modeSettingsChanged = true;
      console.log(`[ui.tsx] Updated max size for ${activeMode} mode to:`, data.largeSizeInPx);
    }

    if (modeSettingsChanged) {
      setSettings(newSettings);
    }

    // Handle font update
    if (data.primaryScannedFontFamily) {
      console.log(`[ui.tsx] Setting font family to ${data.primaryScannedFontFamily} and pending style to ${data.primaryScannedFontStyle}`);
      setFontFamily(data.primaryScannedFontFamily);
      if (data.primaryScannedFontStyle) {
        setPendingStyleSelection(data.primaryScannedFontStyle);
      }
      emit("GET_STYLES_FOR_FAMILY", data.primaryScannedFontFamily);
    }

    // Handle detected naming convention
    if (data.detectedNamingConvention) {
      console.log(`[ui.tsx] Setting naming convention to detected system: ${data.detectedNamingConvention}`);
      setNamingConvention(data.detectedNamingConvention);
    }

    // Set selectedStylesAction based on the source flow
    if (currentView === 'designSystemImport') {
      console.log(`[ui.tsx] Coming from design system import flow - setting selectedStylesAction to "Update Variables"`);
      setSelectedStylesAction("Update Variables");
    } else if (currentView === 'scanResults') {
      console.log(`[ui.tsx] Coming from scan frame flow - setting selectedStylesAction to "Update Variables"`);
      setSelectedStylesAction("Update Variables");
    }

    // After updating the state, we still navigate back to the main view,
    // which will now reflect these new values.
    setCurrentView('main');
    setPreviewExists(true); // Enable tweaking on the main screen
    setScannedFrameTextStyles(null); // Reset the scan results
  }, [activeMode, settings, setSettings, setFontFamily, setPendingStyleSelection, currentView, setActiveFlow, setNamingConvention, setSelectedStylesAction]); // Add setSelectedStylesAction
  // --- END ADDED Callback ---

  // --- SYSTEM-AWARE Dot Values for Sliders ---
  const allTextMainTicks = [12, 13, 14, 15, 16, 17, 18, 19, 20];
  const textMainSliderDotValues = allTextMainTicks.filter(val => val > 12 && val < 20); // Remove ticks at slider min (12) and max (20)
  const ratioSliderDotValues = Object.values(presetRatios).filter(val => val > 1.067 && val < 1.618); // Removes end ticks if they match slider min/max

  // NEW: System-aware slider dot values that adapt to available styles
  const getAvailableStylesForSlider = useCallback((styleKeys: string[]) => {
    const availableStyles: string[] = [];
    for (const key of styleKeys) {
      const conventionName = getConventionName(key, namingConvention);
      // Only include styles that have a valid convention name AND are visible
      if (conventionName && conventionName !== '' && styleVisibility[key] === true) {
        availableStyles.push(key);
      }
    }
    return availableStyles;
  }, [namingConvention, styleVisibility]);

  // Calculate dot values for headline line heights - system aware
  const headlineDotValues = useMemo(() => {
    const headlineStyles = [...TYPOGRAPHY_SCALE_ORDER.HEADINGS];
    const availableHeadlines = getAvailableStylesForSlider(headlineStyles);
    
    if (availableHeadlines.length < 1) {
      return []; // Need at least 1 point for meaningful dots
    }

    const dotValues: number[] = [];
    for (const styleKey of availableHeadlines) {
      const style = fineTunedStyles[styleKey];
      if (style && style.lineHeight) {
        const lineHeightPercent = style.lineHeight * 100;
        if (lineHeightPercent >= 80 && lineHeightPercent <= 200) {
          dotValues.push(lineHeightPercent);
        }
      }
    }
    
    return Array.from(new Set(dotValues)).sort((a, b) => a - b);
  }, [fineTunedStyles, getAvailableStylesForSlider]);

  // Calculate dot values for text line heights - system aware
  const textLineHeightDotValues = useMemo(() => {
    const textStyles = [...TYPOGRAPHY_SCALE_ORDER.TEXT_STYLES];
    const availableTextStyles = getAvailableStylesForSlider(textStyles);
    
    if (availableTextStyles.length < 1) {
      return [];
    }

    const dotValues: number[] = [];
    for (const styleKey of availableTextStyles) {
      const style = fineTunedStyles[styleKey];
      if (style && style.lineHeight) {
        const lineHeightPercent = style.lineHeight * 100;
        if (lineHeightPercent >= 80 && lineHeightPercent <= 200) {
          dotValues.push(lineHeightPercent);
        }
      }
    }
    
    return Array.from(new Set(dotValues)).sort((a, b) => a - b);
  }, [fineTunedStyles, getAvailableStylesForSlider]);

  // Calculate dot values for letter spacing - system aware
  const letterSpacingDotValues = useMemo(() => {
    const allStyles = [...TYPOGRAPHY_SCALE_ORDER.ALL_STYLES];
    const availableStyles = getAvailableStylesForSlider(allStyles);
    
    if (availableStyles.length < 1) {
      return [];
    }

    const dotValues: number[] = [];
    for (const styleKey of availableStyles) {
      const style = fineTunedStyles[styleKey];
      if (style && typeof style.letterSpacing === 'number') {
        dotValues.push(style.letterSpacing);
      }
    }
    
    return Array.from(new Set(dotValues)).sort((a, b) => a - b);
  }, [fineTunedStyles, getAvailableStylesForSlider]);

  // NEW: Get dynamic anchor labels for sliders based on available styles
  const getSliderAnchorLabels = useCallback((type: 'headline' | 'text') => {
    const styleKeys = type === 'headline' 
      ? [...TYPOGRAPHY_SCALE_ORDER.HEADINGS]
      : [...TYPOGRAPHY_SCALE_ORDER.TEXT_STYLES];
    
    const availableStyles = getAvailableStylesForSlider(styleKeys);
    
    if (availableStyles.length < 2) {
      return { min: '', max: '' };
    }

    // Sort by scale points to get proper min/max
    const sortedStyles = availableStyles.sort((a, b) => 
      (TYPOGRAPHY_SCALE_POINTS[b] ?? 0) - (TYPOGRAPHY_SCALE_POINTS[a] ?? 0)
    );

    const maxStyle = sortedStyles[0]; // Largest (highest scale point)
    const minStyle = sortedStyles[sortedStyles.length - 1]; // Smallest (lowest scale point)

    const getDisplayLabel = (styleKey: string) => {
      const conventionName = getConventionName(styleKey, namingConvention);
      return conventionName || getDisplayUIName(styleKey);
    };

    return {
      min: getDisplayLabel(minStyle),
      max: getDisplayLabel(maxStyle)
    };
  }, [getAvailableStylesForSlider, namingConvention, TYPOGRAPHY_SCALE_POINTS, getDisplayUIName]);

  // NEW: Get dynamic anchor styles for the typography calculator
  const getDynamicAnchors = useCallback(() => {
    const headlineStyles = [...TYPOGRAPHY_SCALE_ORDER.HEADINGS];
    const textStyles = [...TYPOGRAPHY_SCALE_ORDER.TEXT_STYLES];
    
    const availableHeadlines = getAvailableStylesForSlider(headlineStyles);
    const availableTextStyles = getAvailableStylesForSlider(textStyles);
    
    if (availableHeadlines.length < 2 || availableTextStyles.length < 2) {
      return undefined; // Use default anchors
    }
    
    // Sort by scale points to get proper min/max
    const sortedHeadlines = availableHeadlines.sort((a, b) => 
      (TYPOGRAPHY_SCALE_POINTS[b] ?? 0) - (TYPOGRAPHY_SCALE_POINTS[a] ?? 0)
    );
    const sortedTextStyles = availableTextStyles.sort((a, b) => 
      (TYPOGRAPHY_SCALE_POINTS[b] ?? 0) - (TYPOGRAPHY_SCALE_POINTS[a] ?? 0)
    );
    
    return {
      headlineMax: sortedHeadlines[0], // Largest headline
      headlineMin: sortedHeadlines[sortedHeadlines.length - 1], // Smallest headline
      textMax: sortedTextStyles[0], // Largest text
      textMin: sortedTextStyles[sortedTextStyles.length - 1], // Smallest text
    };
  }, [getAvailableStylesForSlider, TYPOGRAPHY_SCALE_POINTS]);

  // NEW: Handle dynamic anchor adjustment when sliders change
  const handleSliderAnchorAdjustment = useCallback((
    sliderType: 'headlineLineHeight' | 'textLineHeight' | 'letterSpacing',
    newValues: [number, number]
  ) => {
    console.log(`[ui.tsx] handleSliderAnchorAdjustment called for ${sliderType} with values:`, newValues);
    
    const [minValue, maxValue] = newValues;
    let newSettings = { ...settings };
    let modeSettings = newSettings[activeMode];

    if (sliderType === 'headlineLineHeight') {
      // For headline line height: min is for largest style, max is for smallest style
      const headlineStyles = [...TYPOGRAPHY_SCALE_ORDER.HEADINGS];
      const availableHeadlines = getAvailableStylesForSlider(headlineStyles);
      
      console.log(`[ui.tsx] Available headlines for ${namingConvention}:`, availableHeadlines);
      
      // FIXED: Allow slider updates even with single style for user control
      if (availableHeadlines.length >= 1) {
        // Update the anchor values that control headline line height calculation
        modeSettings.headlineMinLineHeight = minValue; // Controls largest headlines
        modeSettings.headlineMaxLineHeight = maxValue; // Controls smallest headlines
      }
    } else if (sliderType === 'textLineHeight') {
      // For text line height: min is for largest text, max is for smallest text
      const textStyles = [...TYPOGRAPHY_SCALE_ORDER.TEXT_STYLES];
      const availableTextStyles = getAvailableStylesForSlider(textStyles);
      
      console.log(`[ui.tsx] Available text styles for ${namingConvention}:`, availableTextStyles);
      
      // FIXED: Allow slider updates even with single style for user control
      if (availableTextStyles.length >= 1) {
        // Update the anchor values that control text line height calculation
        modeSettings.textMinLineHeight = minValue; // Controls largest text styles
        modeSettings.textMaxLineHeight = maxValue; // Controls smallest text styles
      }
    } else if (sliderType === 'letterSpacing') {
      // For letter spacing: first value is max spacing (large styles), second is min spacing (small styles)
      const allStyles = [...TYPOGRAPHY_SCALE_ORDER.ALL_STYLES];
      const availableStyles = getAvailableStylesForSlider(allStyles);
      
      console.log(`[ui.tsx] Available styles for letter spacing in ${namingConvention}:`, availableStyles);
      
      // FIXED: Allow slider updates even with single style for user control
      if (availableStyles.length >= 1) {
        // Update the anchor values that control letter spacing calculation
        modeSettings.maxLetterSpacing = minValue; // Controls largest styles (first slider handle)
        modeSettings.letterSpacing = maxValue; // Controls smallest styles (second slider handle)
      }
    }

    setSettings(newSettings);
    console.log(`[ui.tsx] Updated ${activeMode} settings for ${sliderType}:`, modeSettings);
  }, [settings, setSettings, activeMode, getAvailableStylesForSlider, namingConvention]);
  // --- END SYSTEM-AWARE Dot Values ---

  // --- ADDED: State for active loading CTA ---
  const [activeLoadingCTA, setActiveLoadingCTA] = useState<string | null>(null);
  // --- END ADDED State ---

  // --- ADDED: Listener for OPERATION_COMPLETE ---
  useEffect(() => {
    const operationCompleteListener = on('OPERATION_COMPLETE', () => {
      console.log('[ui.tsx] Received OPERATION_COMPLETE. Clearing loading CTA.');
      setActiveLoadingCTA(null);
    });
    return () => {
      operationCompleteListener();
    };
  }, []); // Empty dependency array, runs once on mount
  // --- END ADDED Listener ---

  // --- Ref for main content and its original padding (for scroll locking) ---
  const mainContentRef = useRef<HTMLDivElement>(null);
  const originalPaddingRightRef = useRef<string>("");
  // --- END Ref ---

  // --- Refs to track previous slider values --- Moved here after ALL useState declarations ---
  const prevDesktopBaseSizeRef = useRef(desktop.baseSize);
  const prevDesktopScaleRatioRef = useRef(desktop.scaleRatio);
  // Line height split refs
  const prevDesktopHeadlineMinLineHeightRef = useRef(desktop.headlineMinLineHeight);
  const prevDesktopHeadlineMaxLineHeightRef = useRef(desktop.headlineMaxLineHeight);
  const prevDesktopTextMinLineHeightRef = useRef(desktop.textMinLineHeight);
  const prevDesktopTextMaxLineHeightRef = useRef(desktop.textMaxLineHeight);
  const prevDesktopLetterSpacingRef = useRef(desktop.letterSpacing);
  const prevDesktopMaxLetterSpacingRef = useRef(desktop.maxLetterSpacing);
  const prevDesktopMaxSizeRef = useRef(desktop.maxSize); // Correct name
  const prevDesktopMinSizeRef = useRef(desktop.minSize); // Correct name
  const prevDesktopInterpolationTypeRef = useRef(desktop.interpolationType); // Correct name
  // Mobile Refs
  const prevMobileBaseSizeRef = useRef(mobile.baseSize);
  const prevMobileScaleRatioRef = useRef(mobile.scaleRatio);
  // Line height split refs
  const prevMobileHeadlineMinLineHeightRef = useRef(mobile.headlineMinLineHeight);
  const prevMobileHeadlineMaxLineHeightRef = useRef(mobile.headlineMaxLineHeight);
  const prevMobileTextMinLineHeightRef = useRef(mobile.textMinLineHeight);
  const prevMobileTextMaxLineHeightRef = useRef(mobile.textMaxLineHeight);
  const prevMobileLetterSpacingRef = useRef(mobile.letterSpacing);
  const prevMobileMaxLetterSpacingRef = useRef(mobile.maxLetterSpacing);
  const prevMobileMaxSizeRef = useRef(mobile.maxSize); // Correct name
  const prevMobileMinSizeRef = useRef(mobile.minSize); // Correct name
  const prevMobileInterpolationTypeRef = useRef(mobile.interpolationType); // Correct name
  // Refs for shared state
  // REMOVE: const prevSizeOptionRef = useRef(sizeOption); // Keep this ref if sizeOption logic is still somewhere else?
  const prevFontFamilyRef = useRef(fontFamily); // <<< ADD Ref for font family
  // --- End Refs ---

  // --- Effect to reset layout if invalid for mode --- Add this ---
  useEffect(() => {
    if (activeMode === 'mobile' && selectedLayout === 'cleanWaterfall') { 
        console.log(`[ui.tsx] Mobile mode activated with invalid layout (${selectedLayout}). Resetting to specimenCompact.`);
      setSelectedLayout('specimenCompact'); // Reset to a valid mobile layout
    }
    // No need to reset for desktop as all layouts are valid
  }, [activeMode, selectedLayout]);
  // --- End Effect ---

  // --- Style Calculation Logic (Updated) ---
  // REMOVED the entire `calculateStyles` useCallback block. It is now imported.
  
  // --- Lifecycle Effects ---

  // Signal UI readiness on mount
  useEffect(() => {
    console.log("[ui.tsx] UI Mounted. Emitting UI_READY.");
    emit("UI_READY");
  }, []); // Empty dependency array ensures this runs only once on mount

  // --- NEW: Handle KeyDown for Grid Inputs ---
  const handleGridKeyDown = (event: KeyboardEvent, styleName: string, property: keyof TypographyStyle) => {
    if (roundingGridSize === 0 || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) {
      return; // Do nothing if rounding is off or it's not an arrow key
    }

    event.preventDefault(); // Prevent default arrow key behavior

    const currentValueStyle = fineTunedStyles[styleName];
    if (!currentValueStyle) return; // Should not happen if rendered

    let step = 0;
    let currentValue = 0;
    let precision = 0; // For floating point steps

    if (property === 'size') {
        step = 1; // Always use 1px increments for size input, regardless of baseline grid
        currentValue = currentValueStyle.size ?? 0;
        precision = 0;
    } else if (property === 'lineHeight') {
        if (lineHeightUnit === 'px') {
            step = 1; // Always use 1px increments for line height, regardless of baseline grid
            const currentSize = currentValueStyle.size ?? 16;
            currentValue = (currentValueStyle.lineHeight ?? 1.2) * currentSize;
            precision = 0;
        } else {
            step = 5; 
            currentValue = (currentValueStyle.lineHeight ?? 1.3) * 100;
            precision = 0;
        }
    } else if (property === 'letterSpacing') {
        step = 0.25; // Changed from 0.5 to 0.25
        currentValue = currentValueStyle.letterSpacing ?? 0;
        precision = 2; // Precision should be 2 for 0.25 steps
    } else {
        return; // Only handle specific numeric properties
    }

    const delta = event.key === 'ArrowUp' ? step : -step;
    let newValue = currentValue + delta;
    
    if (property === 'size' && newValue < 1) newValue = 1;
    if (property === 'lineHeight' && newValue < 1) newValue = 1; 

    const newValueString = newValue.toFixed(precision);

    console.log(`[handleGridKeyDown] Rounded step. Property: ${property}, New Value: ${newValueString}`);
    handleFineTuneChange(styleName, property, newValueString);
  };
  // --- End NEW KeyDown Handler ---

  // Track previous naming convention to detect changes
  const prevNamingConventionRef = useRef<string>(namingConvention);

  // Main effect: Calculates and RESETS fineTuneStyles on ANY change (sliders, family, style)
  useEffect(() => {
    console.log(`[ui.tsx] Main useEffect TRIGGERED. currentView: ${currentView}`);
    // This condition now correctly allows calculations if not on landing/setup screens,
    // and fineTunedStyles would have been initialized by the effect above.
    if (currentView === 'landing' || currentView === 'scanResults' || currentView === 'textInput' || currentView === 'textStyleAssignment') {
      console.log("[ui.tsx] On non-main screen, skipping main useEffect calculations related to UI changes.");
      return; 
    }
    console.log(`[ui.tsx] Main useEffect RUNNING for UI updates. Mode: ${activeMode}`);
    
    // 🔧 FIX: Store existing custom names AND textCase overrides before recalculation
    const existingCustomNames: { [key: string]: string } = {};
    const existingTextCaseOverrides: { [key: string]: string } = {};
    Object.keys(fineTunedStyles).forEach(key => {
      const style = fineTunedStyles[key];
      if (style?.customName) {
        existingCustomNames[key] = style.customName;
      }
      if (style?.textCase && style.textCase !== 'Original') {
        existingTextCaseOverrides[key] = style.textCase;
        console.log(`[ui.tsx] 🔍 DEBUG: Found textCase override for "${key}": "${style.textCase}"`);
      }
    });
    
    // Detect if naming convention changed (should clear custom names)
    const namingConventionChanged = prevNamingConventionRef.current !== namingConvention;
    if (namingConventionChanged) {
      console.log(`[ui.tsx] 🏷️ Naming convention changed: "${prevNamingConventionRef.current}" -> "${namingConvention}". Custom names will be cleared.`);
      prevNamingConventionRef.current = namingConvention;
    } else {
      console.log(`[ui.tsx] 🎯 Preserving ${Object.keys(existingCustomNames).length} custom names and ${Object.keys(existingTextCaseOverrides).length} textCase overrides during recalculation`);
    }
    
    const dynamicAnchors = getDynamicAnchors();
    console.log(`[ui.tsx] Dynamic anchors for ${namingConvention}:`, dynamicAnchors);
    const effectivePrimaryFont = getEffectiveFontFamily();
    const effectiveSecondaryFont = secondaryFontEnabled ? getEffectiveSecondaryFontFamily() : undefined;
    
    console.log(`[ui.tsx] 🧮 calculateStyles called with:`);
    console.log(`[ui.tsx] 🧮   Primary font: ${effectivePrimaryFont}`);
    console.log(`[ui.tsx] 🧮   Secondary font: ${effectiveSecondaryFont} (enabled: ${secondaryFontEnabled})`);
    
    const newTypeSystem = calculateStyles({
      modeSettings: settings[activeMode],
      fontFamily: effectivePrimaryFont,
      fontStyle: getEffectiveWeight(), // Use effective weight (includes preview)
      lineHeightCurve,
      letterSpacingCurve,
      availableStyleAnchors: dynamicAnchors,
      secondaryFontFamily: effectiveSecondaryFont,
      secondaryFontStyle: secondaryFontEnabled ? getEffectiveSecondaryWeight() : undefined, // Use effective secondary weight
    });
    
    // 🔧 FIX: Merge back custom names AND textCase overrides unless naming convention changed
    if (!namingConventionChanged) {
      // Restore custom names
      if (Object.keys(existingCustomNames).length > 0) {
        Object.keys(existingCustomNames).forEach(key => {
          if (newTypeSystem[key]) {
            newTypeSystem[key] = {
              ...newTypeSystem[key],
              customName: existingCustomNames[key]
            };
          }
        });
        console.log(`[ui.tsx] ✅ Restored ${Object.keys(existingCustomNames).length} custom names: ${Object.keys(existingCustomNames).join(', ')}`);
      }
      
      // 🎯 CRITICAL: Restore textCase overrides from grid
      if (Object.keys(existingTextCaseOverrides).length > 0) {
        Object.keys(existingTextCaseOverrides).forEach(key => {
          if (newTypeSystem[key]) {
            newTypeSystem[key] = {
              ...newTypeSystem[key],
              textCase: existingTextCaseOverrides[key]
            };
          }
        });
        console.log(`[ui.tsx] 🎯 Restored ${Object.keys(existingTextCaseOverrides).length} textCase overrides: ${Object.keys(existingTextCaseOverrides).map(k => `${k}→${existingTextCaseOverrides[k]}`).join(', ')}`);
      }
    }
    
    // 🔧 CRITICAL FIX: Apply font source mappings after system recalculation
    // BUT ONLY if we're NOT in preview mode (preview should only affect canvas, not state)
    const systemWithFontSources = { ...newTypeSystem };
    
    // Check if we're in preview mode (any preview active)
    const isInPreviewMode = isPreviewMode || isSecondaryPreviewMode || isWeightPreviewMode || isSecondaryWeightPreviewMode;
    
    if (!isInPreviewMode && Object.keys(styleFontSources).length > 0) {
      console.log(`[ui.tsx] 🔧 Applying font source mappings (not in preview mode)`);
      Object.keys(styleFontSources).forEach(styleKey => {
        if (systemWithFontSources[styleKey]) {
          const source = styleFontSources[styleKey];
          // Use committed fonts, not effective (preview) fonts for state updates
          const targetFontFamily = source === 'primary' ? fontFamily : secondaryFontFamily;
          if (targetFontFamily) {
            // Get the current weight for this style
            const currentWeight = systemWithFontSources[styleKey].fontStyle;
            
            // Get available weights for the target font
            const availableWeights = actualAvailableFontsList
              .filter((f: any) => f.family === targetFontFamily)
              .map((f: any) => f.style);
            
            // Determine the weight to use
            let weightToUse = currentWeight;
            if (!availableWeights.includes(currentWeight)) {
              // Weight not available - fallback to main section weight
              const mainWeight = source === 'primary' ? selectedStyle : secondarySelectedStyle;
              if (availableWeights.includes(mainWeight)) {
                weightToUse = mainWeight;
                console.log(`[ui.tsx] 🔧 Weight "${currentWeight}" not available in ${targetFontFamily}, falling back to main section weight: ${mainWeight}`);
              } else {
                // Main section weight also not available - use first available or Regular
                weightToUse = availableWeights.includes('Regular') ? 'Regular' : (availableWeights[0] || 'Regular');
                console.log(`[ui.tsx] 🔧 Main section weight "${mainWeight}" not available in ${targetFontFamily}, using fallback: ${weightToUse}`);
              }
            }
            
            // 🎯 FIX: Preserve ALL existing style properties (especially textCase from grid overrides)
            // Get existing style from fineTunedStyles to preserve grid customizations
            const existingStyleFromGrid = fineTunedStyles[styleKey];
            
            systemWithFontSources[styleKey] = {
              ...systemWithFontSources[styleKey],
              fontFamily: targetFontFamily,
              fontStyle: weightToUse,
              // 🎯 CRITICAL: Preserve textCase and customName from grid overrides
              ...(existingStyleFromGrid?.textCase && { textCase: existingStyleFromGrid.textCase }),
              ...(existingStyleFromGrid?.customName && { customName: existingStyleFromGrid.customName })
            };
            console.log(`[ui.tsx] 🔧 Preserved font source mapping: ${styleKey} → ${source} (${targetFontFamily} ${weightToUse})`);
            if (existingStyleFromGrid?.textCase) {
              console.log(`[ui.tsx] 🎯 Preserved textCase override: ${styleKey} → ${existingStyleFromGrid.textCase}`);
            }
          }
        }
      });
    } else if (isInPreviewMode) {
      console.log(`[ui.tsx] 🔄 Skipping font source mapping preservation (in preview mode)`);
    }
    
    setFineTunedStyles(systemWithFontSources);
    
    // Clear manual edits flag since we just recalculated the system
    setHasManualGridEdits(false);
    
    console.log("[ui.tsx] Reset/Updated fineTunedStyles in main useEffect with font source mappings preserved.");
    // ... rest of the main useEffect ...
  }, [
    currentView, /*calculateStyles,*/ getEffectiveFontFamily, getEffectiveWeight, // Use effective font and weight
    // Add all slider states that affect calculateStyles: 
    settings, // <<< REPLACES ALL THE INDIVIDUAL STATES
    lineHeightCurve, letterSpacingCurve, // If these affect calculateStyles
    previewExists, showSpecLabels, roundingGridSize, activeMode,
    namingConvention, // ONLY naming convention, not the derived values
    secondaryFontEnabled, getEffectiveSecondaryFontFamily, getEffectiveSecondaryWeight,
    styleFontSources, // CRITICAL: Include font source mappings to preserve toggles
    // CRITICAL: Include preview states to skip font source preservation during preview
    isPreviewMode, isSecondaryPreviewMode, isWeightPreviewMode, isSecondaryWeightPreviewMode
  ]);

  // --- Effect to update previous value refs --- Update ALL refs ---
  useEffect(() => {
    // Desktop refs
    prevDesktopBaseSizeRef.current = desktop.baseSize;
    prevDesktopScaleRatioRef.current = desktop.scaleRatio;
    prevDesktopHeadlineMinLineHeightRef.current = desktop.headlineMinLineHeight;
    prevDesktopHeadlineMaxLineHeightRef.current = desktop.headlineMaxLineHeight;
    prevDesktopTextMinLineHeightRef.current = desktop.textMinLineHeight;
    prevDesktopTextMaxLineHeightRef.current = desktop.textMaxLineHeight;
    prevDesktopLetterSpacingRef.current = desktop.letterSpacing;
    prevDesktopMaxLetterSpacingRef.current = desktop.maxLetterSpacing;
    // Mobile refs 
    prevMobileBaseSizeRef.current = mobile.baseSize;
    prevMobileScaleRatioRef.current = mobile.scaleRatio;
    prevMobileHeadlineMinLineHeightRef.current = mobile.headlineMinLineHeight;
    prevMobileHeadlineMaxLineHeightRef.current = mobile.headlineMaxLineHeight;
    prevMobileTextMinLineHeightRef.current = mobile.textMinLineHeight;
    prevMobileTextMaxLineHeightRef.current = mobile.textMaxLineHeight;
    prevMobileLetterSpacingRef.current = mobile.letterSpacing;
    prevMobileMaxLetterSpacingRef.current = mobile.maxLetterSpacing;
    prevMobileInterpolationTypeRef.current = mobile.interpolationType;
    prevFontFamilyRef.current = fontFamily; // <<< Update font family ref
  }); // Run on every render to capture the latest state for the next comparison
  // --- End Update Refs Effect ---

  // Cleanup debounce timer on unmount
  useEffect(() => {
      return () => {
          if (debounceTimer) {
              clearTimeout(debounceTimer);
          }
      };
  }, [debounceTimer]);

  // Handle the Generate button click
  const handleGenerateSpecimen = useCallback(() => {
    // Renamed handler
    console.log(
      "[ui.tsx] Emitting GENERATE_PREVIEW with showSpecLabels:",
      showSpecLabels,
    );
    setActiveLoadingCTA('generate'); // Set loading state
    emit("GENERATE_PREVIEW", { typeSystem: fineTunedStyles, selectedStyle, showSpecLabels }); // Include showSpecLabels
    setPreviewExists(true);
  }, [fineTunedStyles, selectedStyle, showSpecLabels]);

  // Handle Create Styles button click
  const handleCreateStyles = useCallback(() => {
    console.log(`[ui.tsx] Emitting CREATE_STYLES for mode: ${activeMode}. Baseline grid enabled: ${roundingGridSize > 0}`);
    setActiveLoadingCTA('create');

    let systemToModify = { ...fineTunedStyles };

    // 🔍 FILTER: Exclude hidden styles from export
    const filteredSystem: TypographySystem = {};
    Object.keys(systemToModify).forEach(key => {
      // Only include styles that are visible (not hidden with eye toggle)
      if (styleVisibility[key] !== false) {
        filteredSystem[key] = systemToModify[key];
      } else {
        console.log(`[ui.tsx] 🚫 Excluding hidden style from CREATE_STYLES: ${key}`);
      }
    });

    // Apply baseline grid if enabled
    if (roundingGridSize > 0) {
      const filteredKeys = Object.keys(filteredSystem);
      systemToModify = applyRoundingToSystem(filteredSystem, roundingGridSize);
    } else {
      systemToModify = filteredSystem;
    }

    // Create the final system with the correct names
    const systemToSend: TypographySystem = {};
    for (const key in systemToModify) {
      const style = systemToModify[key];
      const conventionName = getConventionName(key, namingConvention);
      const finalName = style.customName || conventionName || getDisplayUIName(key);
      systemToSend[finalName] = style;
    }

    console.log(`[ui.tsx] CREATE_STYLES: Exporting ${Object.keys(systemToSend).length} visible styles`);

    // Emit the potentially fine-tuned and conditionally rounded styles
    emit("CREATE_STYLES", { 
        typeSystem: systemToSend, // Send the processed system
        selectedStyle, 
        activeMode,
        namingConvention: namingConventionRef.current,
        roundingGridSize,
        lineHeightUnit
    }); 
  }, [fineTunedStyles, selectedStyle, activeMode, roundingGridSize, namingConvention, getDisplayUIName, applyRoundingToSystem, styleVisibility]);

  // NEW: Handle Update Styles button click
  const handleUpdateStyles = useCallback(() => {
    console.log(`[ui.tsx] Emitting UPDATE_STYLES for mode: ${activeMode}. Baseline grid enabled: ${roundingGridSize > 0}`);
    setActiveLoadingCTA('update'); // Use a new CTA state

    let systemToModify = { ...fineTunedStyles };

    // 🔍 FILTER: Exclude hidden styles from export
    const filteredSystem: TypographySystem = {};
    Object.keys(systemToModify).forEach(key => {
      // Only include styles that are visible (not hidden with eye toggle)
      if (styleVisibility[key] !== false) {
        filteredSystem[key] = systemToModify[key];
      } else {
        console.log(`[ui.tsx] 🚫 Excluding hidden style from UPDATE_STYLES: ${key}`);
      }
    });

    // Apply baseline grid if enabled
    if (roundingGridSize > 0) {
      systemToModify = applyRoundingToSystem(filteredSystem, roundingGridSize);
    } else {
      systemToModify = filteredSystem;
    }

    // When updating, we should use the raw internal key, not the convention name
    // The backend will handle mapping this to the correct Figma style name via the blueprint
    const systemToSend: TypographySystem = { ...systemToModify };

    console.log(`[ui.tsx] UPDATE_STYLES: Updating ${Object.keys(systemToSend).length} visible styles`);

    // Emit the potentially fine-tuned and conditionally rounded styles
    emit("UPDATE_STYLES", { 
        typeSystem: systemToSend,
        selectedStyle, 
        activeMode,
        namingConvention: namingConventionRef.current, // <<< FIX: Use ref to avoid stale state
        roundingGridSize,
        lineHeightUnit
    }); 
  }, [fineTunedStyles, selectedStyle, activeMode, roundingGridSize, applyRoundingToSystem, styleVisibility]);

  // Handler for the NEW Generate Waterfall button
  const handleGenerateWaterfallPreview = useCallback(() => {
    console.log("[ui.tsx] Emitting CREATE_WATERFALL for inline preview");
    // Include the current waterfall text
    emit("CREATE_WATERFALL", {
      typeSystem: fineTunedStyles,
      selectedStyle,
      sampleText: waterfallText,
    });
  }, [fineTunedStyles, selectedStyle, waterfallText]);

  // Update function for fine-tune inputs
  // Helper function to apply grid font source mappings to a typography system
  const applyGridFontSourceMappings = useCallback((system: TypographySystem): TypographySystem => {
    if (Object.keys(styleFontSources).length === 0) return system;
    
    const systemWithMappings = { ...system };
    Object.keys(styleFontSources).forEach(styleKey => {
      if (systemWithMappings[styleKey]) {
        const source = styleFontSources[styleKey];
        const targetFontFamily = source === 'primary' ? getEffectiveFontFamily() : getEffectiveSecondaryFontFamily();
        if (targetFontFamily) {
          // Get the current weight for this style
          const currentWeight = systemWithMappings[styleKey].fontStyle;
          
          // Get available weights for the target font
          const availableWeights = actualAvailableFontsList
            .filter((f: any) => f.family === targetFontFamily)
            .map((f: any) => f.style);
          
          // Determine the weight to use
          let weightToUse = currentWeight;
          if (!availableWeights.includes(currentWeight)) {
            // Weight not available - fallback to main section weight
            const mainWeight = source === 'primary' ? getEffectiveWeight() : getEffectiveSecondaryWeight();
            if (availableWeights.includes(mainWeight)) {
              weightToUse = mainWeight;
            } else {
              // Main section weight also not available - use first available or Regular
              weightToUse = availableWeights.includes('Regular') ? 'Regular' : (availableWeights[0] || 'Regular');
            }
          }
          
          // 🎯 FIX: Preserve ALL existing style properties (especially textCase from grid overrides)
          // Get existing style from fineTunedStyles to preserve grid customizations
          const existingStyleFromGrid = fineTunedStyles[styleKey];
          
          systemWithMappings[styleKey] = {
            ...systemWithMappings[styleKey],
            fontFamily: targetFontFamily,
            fontStyle: weightToUse,
            // 🎯 CRITICAL: Preserve textCase and customName from grid overrides
            ...(existingStyleFromGrid?.textCase && { textCase: existingStyleFromGrid.textCase }),
            ...(existingStyleFromGrid?.customName && { customName: existingStyleFromGrid.customName })
          };
          console.log(`[ui.tsx] 🔧 Applied grid font source mapping for preview: ${styleKey} → ${source} (${targetFontFamily} ${weightToUse})`);
          if (existingStyleFromGrid?.textCase) {
            console.log(`[ui.tsx] 🎯 Preserved textCase override for canvas: ${styleKey} → ${existingStyleFromGrid.textCase}`);
          }
        }
      }
    });
    return systemWithMappings;
  }, [styleFontSources, getEffectiveFontFamily, getEffectiveSecondaryFontFamily, getEffectiveWeight, getEffectiveSecondaryWeight, actualAvailableFontsList, fontFamily, secondaryFontFamily, fineTunedStyles]);

  const handleFineTuneChange = (
    styleName: string,
    property: keyof TypographyStyle,
    value: string,
  ) => {
    let updatedStyles: TypographySystem | null = null;
    let preciseValue: number | string = value;

    const currentStyle = fineTunedStyles[styleName];
    if (!currentStyle) return;

    // --- NEW: Track manual edits for reset button detection ---
    if (property === 'size' || property === 'lineHeight' || property === 'letterSpacing' || property === 'fontStyle' || property === 'fontFamily') {
      setHasManualGridEdits(true);
      console.log(`[ui.tsx] 🔧 Manual grid edit detected: ${styleName}.${property} = ${value}`);
    }
    // --- END NEW ---

    if (property === "size") {
      const newSize = parseFloat(value);
      if (!isNaN(newSize)) {
        const oldLineHeightInPx = (currentStyle.lineHeight ?? 0) * (currentStyle.size ?? 0);
        const newLineHeightMultiplier = (currentStyle.size ?? 0) > 0 ? oldLineHeightInPx / newSize : 0;

        updatedStyles = {
          ...fineTunedStyles,
          [styleName]: {
            ...(currentStyle || {}),
            size: newSize,
            lineHeight: lineHeightUnit === 'px' ? newLineHeightMultiplier : currentStyle.lineHeight,
          } as TypographyStyle,
        };
      }
    } else if (property === "lineHeight") {
      const numericValue = parseFloat(value);
      if (!isNaN(numericValue)) {
        let newMultiplier = 0;
        if (lineHeightUnit === 'px') {
          const currentSize = currentStyle.size ?? 16;
          newMultiplier = currentSize > 0 ? numericValue / currentSize : 0;
        } else {
          newMultiplier = numericValue / 100;
        }
        updatedStyles = {
          ...fineTunedStyles,
          [styleName]: { ...(currentStyle || {}), lineHeight: newMultiplier } as TypographyStyle,
        };
      }
    } else if (property === "letterSpacing") {
      const numericValue = parseFloat(value);
      if (!isNaN(numericValue)) {
        updatedStyles = {
          ...fineTunedStyles,
          [styleName]: { ...(currentStyle || {}), letterSpacing: numericValue } as TypographyStyle,
        };
      }
    } else if (property === "fontStyle" || property === "textCase" || property === "customName" || property === "fontFamily") {
      const newStyle = {
        ...(currentStyle || {}),
        [property]: value,
      };

      if (property === 'customName' && value === '') {
        delete newStyle.customName;
      }
      
      // 🔍 DEBUG: Log textCase changes specifically
      if (property === 'textCase') {
        console.log(`[ui.tsx] 🎯 DEBUG handleFineTuneChange textCase: "${styleName}" changing from "${currentStyle?.textCase || 'undefined'}" to "${value}"`);
        console.log(`[ui.tsx] 🎯 DEBUG newStyle after change:`, newStyle);
      }
      
      updatedStyles = {
        ...fineTunedStyles,
        [styleName]: newStyle as TypographyStyle,
      };
    }

    if (updatedStyles) {
      setFineTunedStyles(updatedStyles);
      
      if (previewExists) {
        // CRITICAL: Apply grid font source mappings before sending to canvas
        const systemWithMappings = applyGridFontSourceMappings(updatedStyles);
        const systemToSend = roundingGridSize > 0 ? applyRoundingToSystem(systemWithMappings, roundingGridSize) : systemWithMappings;
        
        console.log(
          `[ui.tsx] FineTune Change: Emitting UPDATE_PREVIEW. Mode: ${activeMode}, Baseline grid applied: ${roundingGridSize > 0}`,
        );
        emit("UPDATE_PREVIEW", {
          typeSystem: systemToSend,
          selectedStyle,
          showSpecLabels,
          availableStyles,
          activeMode,
          activeScaleRatio: activeMode === 'desktop' ? desktop.scaleRatio : mobile.scaleRatio,
          styleVisibility, // <<< ADDED: Include styleVisibility
          namingConvention, // ADDED: Include naming convention
          showGrid: roundingGridSize > 0, // ADDED: Include grid overlay state
          roundingGridSize, // ADDED: Include grid size
          lineHeightUnit, // FIXED: Include line height unit
          // CRITICAL: Include font parameters for decorative elements
          baseFontFamily: getEffectiveFontFamily(),
          secondaryFontFamily: secondaryFontEnabled ? getEffectiveSecondaryFontFamily() : undefined,
          secondaryFontStyle: secondaryFontEnabled ? getEffectiveSecondaryWeight() : undefined,
        } as UpdatePreviewRequest);
      }
    }
  };

  // Handler for font source changes (moved here after handleFineTuneChange declaration)
  const onStyleFontSourceChange = useCallback((styleName: string, source: 'primary' | 'secondary') => {
    // Update the mapping
    setStyleFontSources(prev => ({
      ...prev,
      [styleName]: source
    }));
    
    // CRITICAL: Update the actual style object with the correct font family
    const fontFamily = source === 'primary' ? getEffectiveFontFamily() : getEffectiveSecondaryFontFamily();
    handleFineTuneChange(styleName, 'fontFamily', fontFamily);
  }, [getEffectiveFontFamily, getEffectiveSecondaryFontFamily, handleFineTuneChange, styleFontSources]);

  // Handler for weight changes (moved here after handleFineTuneChange declaration)
  const onStyleWeightChange = useCallback((styleName: string, weight: string) => {
    // Get the current font source for this style
    const currentSource = styleFontSources[styleName] || (styleName.startsWith('h') || styleName === 'display' ? 'secondary' : 'primary');
    
    // Update both fontStyle AND fontFamily properties
    const fontFamily = currentSource === 'primary' ? getEffectiveFontFamily() : getEffectiveSecondaryFontFamily();
    
    // Update font family first, then weight
    handleFineTuneChange(styleName, 'fontFamily', fontFamily);
    handleFineTuneChange(styleName, 'fontStyle', weight);
  }, [styleFontSources, getEffectiveFontFamily, getEffectiveSecondaryFontFamily, handleFineTuneChange]);

  // --- Calculate selected preset value for dropdown ---
  const tolerance = 0.001; // Tolerance for float comparison
  let selectedPresetValue = "custom"; // Default value if no preset matches
  let selectedPresetName = ""; // Store the preset name
  // *** Use desktopScaleRatio for comparison for now ***
  const currentRatioToCompare = activeMode === 'desktop' ? desktop.scaleRatio : mobile.scaleRatio;
  for (const [name, value] of Object.entries(presetRatios)) {
    if (Math.abs(currentRatioToCompare - value) < tolerance) {
      selectedPresetValue = value.toFixed(3); // Use the string representation with 3 decimals
      selectedPresetName = name;
      break;
    }
  }
  
  // Function to format the scale ratio display text
  const getScaleRatioDisplayText = () => {
    if (selectedPresetName) {
      // Format: "Perfect Fourth" (title case, no hyphen)
      const formattedName = selectedPresetName.split(' ').map(word => 
        word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
      ).join(' ');
      return formattedName; // MODIFIED: Only return the formatted name
    }
    // If no preset matches, fall back to showing the number, though this case should be less common
    // if the dropdown always selects a preset or custom is handled differently.
    const ratio = activeMode === 'desktop' ? desktop.scaleRatio : mobile.scaleRatio;
    return ratio.toFixed(3); 
  };

  // NEW: Combined handler for the main Generate Preview button
  const handleGeneratePreview = useCallback((layoutOverride?: PreviewLayoutType) => {
    const layoutToUse = layoutOverride || selectedLayout;
    console.log(
      `[ui.tsx] handleGeneratePreview (Footer) called for layout: ${layoutToUse}, mode: ${activeMode}`,
    );
    
    setActiveFlow('generator');
    setStructuredTextPayload(null);
    setTextSelectionButtonMode('select');
    setActiveLoadingCTA('generate');
    
    // 🎯 FIX: Use fineTunedStyles (preserves textCase overrides) instead of fresh calculateStyles
    // Apply font source mappings to the current fineTunedStyles which includes all grid overrides
    const systemWithMappings = applyGridFontSourceMappings(fineTunedStyles);
    const currentSystemForPreview = roundingGridSize > 0 ? applyRoundingToSystem(systemWithMappings, roundingGridSize) : systemWithMappings;

    let eventData: Partial<CreatePreviewEvent> = { 
        typeSystem: currentSystemForPreview, 
        selectedStyle,
        showSpecLabels,
        activeMode, 
        activeScaleRatio: activeMode === 'desktop' ? desktop.scaleRatio : mobile.scaleRatio
    };

    if (layoutToUse === 'structuredText') {
      eventData.llmOutput = genericArticleContent;
    }

    emit('CREATE_PREVIEW', {
      action: 'create',
      layoutType: layoutToUse,
      namingConvention, // ADDED: Include naming convention
      showGrid: roundingGridSize > 0,
      roundingGridSize,
      lineHeightUnit, // FIXED: Include line height unit for new frames
      styleVisibility, // ADDED: Include grid visibility state
      ...eventData
    });
    console.log(`[ui.tsx] CREATE_PREVIEW emitted with naming convention: ${namingConvention}`);
    setPreviewExists(true);

  }, [
    fineTunedStyles, // 🎯 CRITICAL: Use fineTunedStyles as dependency instead of settings/fonts
    applyGridFontSourceMappings,
    roundingGridSize,
    applyRoundingToSystem,
    showSpecLabels, 
    selectedLayout, 
    activeMode, 
    desktop.scaleRatio, 
    mobile.scaleRatio,
    namingConvention,
    lineHeightUnit // FIXED: Added missing dependency for line height unit
  ]);

  // NEW: Context-aware handler for the "Reset" button logic
  const handleContextualGenerate = useCallback(() => {
    console.log(
      `[ui.tsx] handleContextualGenerate (Reset) called. Flow: ${activeFlow}`
    );
    setTextSelectionButtonMode('select');
    
    // 🎯 FIX: Use fineTunedStyles (preserves textCase overrides) instead of fresh calculateStyles
    // Apply font source mappings to the current fineTunedStyles which includes all grid overrides
    const systemWithMappings = applyGridFontSourceMappings(fineTunedStyles);
    const currentSystemForPreview = roundingGridSize > 0 ? applyRoundingToSystem(systemWithMappings, roundingGridSize) : systemWithMappings;

    let eventData: Partial<CreatePreviewEvent> = {
      typeSystem: currentSystemForPreview,
      selectedStyle,
      showSpecLabels,
      activeMode,
      activeScaleRatio: activeMode === 'desktop' ? desktop.scaleRatio : mobile.scaleRatio,
    };

    let layoutType: PreviewLayoutType = selectedLayout;
    if (activeFlow === 'structuredText') {
      layoutType = 'structuredText';
      eventData.llmOutput = structuredTextPayload || undefined;
    }
    
    emit('CREATE_PREVIEW', {
      action: 'reset',
      layoutType: layoutType,
      namingConvention, // ADDED: Include naming convention
      showGrid: roundingGridSize > 0,
      roundingGridSize,
      lineHeightUnit, // FIXED: Include line height unit for reset frames
      ...eventData
    } as CreatePreviewEvent);
    setPreviewExists(true);

  }, [
    fineTunedStyles, // 🎯 CRITICAL: Use fineTunedStyles as dependency instead of settings/fonts
    applyGridFontSourceMappings,
    roundingGridSize,
    applyRoundingToSystem,
    showSpecLabels,
    activeFlow,
    structuredTextPayload,
    selectedLayout,
    activeMode,
    desktop.scaleRatio,
    mobile.scaleRatio,
    namingConvention,
    lineHeightUnit // FIXED: Added missing dependency for line height unit
  ]);
  // --- END Combined handler ---

  // --- NEW: Handler for the dynamic Select/Reset button ---
  const handleSelectOrResetClick = useCallback(() => {
    if (textSelectionButtonMode === 'select') {
      emit('SELECT_PREVIEW_TEXT_NODES');
      setTextSelectionButtonMode('reset');
    } else {
      // This is the 'reset' action, which now calls the new context-aware function.
      handleContextualGenerate();
    }
  }, [textSelectionButtonMode, handleContextualGenerate, emit, setTextSelectionButtonMode]);
  // --- END NEW ---

  // --- NEW: UI panels state via store ---
  // Subscribe to panel openness to keep UI reactive
  const [openSections, setOpenSectionsLocal] = useState(useAppStore.getState().uiPanels.openSections);
  useEffect(() => {
    const unsub = useAppStore.subscribe((state) => {
      setOpenSectionsLocal(state.uiPanels.openSections);
    });
    return () => { unsub(); };
  }, []);
  const toggleSection = useCallback((name: string) => useAppStore.getState().uiPanels.toggleOne(name), []);

  // --- NEW: useEffect for Base Size Preset Dropdown Outside Click ---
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
  // --- END NEW useEffect ---

  // --- NEW: useEffect to set default styles action based on activeFlow ---
  useEffect(() => {
    if (activeFlow === 'designSystemImport') {
      setSelectedStylesAction("Update Variables");
    } else {
      setSelectedStylesAction("Create Variables");
    }
  }, [activeFlow]);

  // <<< ADD UseEffect to Lock/Unlock Main Content Scroll >>>
  useEffect(() => {
    const mainEl = mainContentRef.current;
    if (!mainEl) return;

    const isAnyDropdownOpen =
      isScaleRatioPresetListOpen ||
      isSpecimenLayoutListOpen ||
      isTextPresetListOpen ||
      isStylesDropdownOpen ||
      isLineHeightHeadlinesCurveOpen ||
      isLineHeightTextCurveOpen ||
      isLetterSpacingCurveOpen ||
      isRoundingDropdownOpen || 
      isBaseSizePresetOpen || 
      (openGridFontStyleDropdownKey !== null);

    if (isAnyDropdownOpen) {
      const scrollbarVisible = mainEl.scrollHeight > mainEl.clientHeight;
      if (scrollbarVisible && !mainEl.classList.contains('main-content-scroll-locked')) {
        originalPaddingRightRef.current = mainEl.style.paddingRight || getComputedStyle(mainEl).paddingRight || "0px";
        const scrollbarWidth = mainEl.offsetWidth - mainEl.clientWidth;
        const currentPaddingStr = originalPaddingRightRef.current.replace('px', '');
        const currentPaddingNum = parseFloat(currentPaddingStr) || 0;
        mainEl.style.paddingRight = `${currentPaddingNum + scrollbarWidth}px`;
      }
      mainEl.classList.add('main-content-scroll-locked');
    } else {
      if (mainEl.classList.contains('main-content-scroll-locked')) {
        mainEl.classList.remove('main-content-scroll-locked');
        mainEl.style.paddingRight = originalPaddingRightRef.current;
      }
    }
  }, [
    isScaleRatioPresetListOpen, 
    isSpecimenLayoutListOpen, isTextPresetListOpen, 
    isStylesDropdownOpen,
    isLineHeightHeadlinesCurveOpen, isLineHeightTextCurveOpen,
    isLetterSpacingCurveOpen,
    isRoundingDropdownOpen, 
    isBaseSizePresetOpen, 
    openGridFontStyleDropdownKey
  ]);
  // <<< END ADD >>>

  // --- NEW: State for current view and selected flow ---
  // const [currentView, setCurrentView] = useState<'landing' | 'main' | 'frame' | 'scanResults' | 'textInput' | 'textStyleAssignment'>('landing'); // MODIFIED to include new views // MOVED EARLIER
  // --- END NEW State ---

  // --- Callback for FrameFlowScreen to pass scanned styles and trigger navigation ---
  const handleFrameScanComplete = (data: {
    success: boolean; 
    detectedStyles: DetectedTextStyle[]; 
    message?: string; 
    primaryScannedFontFamily?: string; 
    primaryScannedFontStyle?: string;
    primaryScannedBaseSize?: number; // ADDED
  }) => {
    console.log('[ui.tsx] handleFrameScanComplete called with primary base size:', data.primaryScannedBaseSize);
    if (data.success && data.detectedStyles.length > 0) {
      // Pre-calculate a target type system based on the *current* main UI settings,
      // but override the base size with the one detected from the scan.
      // This gives the "Apply Matches" screen a relevant system to work with.
      const newTargetSystem = calculateStyles({
        modeSettings: settings[activeMode], // Use current mode's settings
        fontFamily: getEffectiveFontFamily(), // Use effective font (preview or committed)
        fontStyle: getEffectiveWeight(), // Use effective weight (includes preview)
        lineHeightCurve, // Pass current curve
        letterSpacingCurve, // Pass current curve
        explicitBaseSize: data.primaryScannedBaseSize, // IMPORTANT: Override with detected base size
        secondaryFontFamily: secondaryFontEnabled ? getEffectiveSecondaryFontFamily() : undefined,
        secondaryFontStyle: secondaryFontEnabled ? getEffectiveSecondaryWeight() : undefined, // Use effective secondary weight
    });
    setExplicitTargetSystemForScan(newTargetSystem);

    setScannedFrameTextStyles(data.detectedStyles);
    // setCurrentView('scanResults'); // This is now the default view after landing
    } else {
      // Handle error case - maybe show a toast or alert in the UI
      console.error("Frame scan failed or returned no styles:", data.message);
      // If the scan fails, we might want to stay on the scan results screen but show an empty state or message.
      // For now, we clear the existing styles to indicate nothing was found.
      setScannedFrameTextStyles([]);
    }
  };
  // --- END ADDED HANDLER ---

  // --- ADDED: Listener for LOADED_SETTINGS in TypographyUI ---
  useEffect(() => {
    const handleLoadedSettings = on('LOADED_SETTINGS', (settings: { apiKey?: string | null }) => {
      console.log('[TypographyUI] Received LOADED_SETTINGS:', settings);
      if (settings.apiKey) {
        setLoadedApiKey(settings.apiKey);
      }
    });
    // Request settings when TypographyUI mounts, in case main.ts already loaded them
    // before this specific listener was attached (e.g., if UI_READY was handled quickly).
    // This ensures we try to get the key if it's already available in main.ts.
    // However, main.ts currently only sends LOADED_SETTINGS in response to UI_READY.
    // For a more robust fetch, main.ts could handle a direct request if needed,
    // but for now, this listener will catch the one after UI_READY.

    return () => {
      handleLoadedSettings(); // Cleanup listener
    };
  }, []);
  // --- END ADDED Listener ---

  // --- ADDED: Listener for NAVIGATE_TO_MAIN_VIEW --- 
  useEffect(() => {
    const handleNavigate = on('NAVIGATE_TO_MAIN_VIEW', () => {
      console.log('[TypographyUI] Received NAVIGATE_TO_MAIN_VIEW. Setting currentView to main.');
      setCurrentView('main');
      setPreviewExists(true); // <<< ADD THIS LINE to enable tweaking updates
    });
    return () => {
      handleNavigate(); // Cleanup listener
    };
  // Ensure all dependencies of this effect are listed if setCurrentView or setPreviewExists are props or complex
  // For useState setters, they are stable and don't strictly need to be in deps, but including them is safer practice.
  }, [setCurrentView, setPreviewExists]); 
  // --- END ADDED Listener ---

  // --- ADDED: Listener for structured text processing response ---
  useEffect(() => {
    const handleProcessResponse = on('PROCESS_UNFORMATTED_TEXT_RESPONSE', (data: ProcessUnformattedTextResponseEvent) => {
      if (data.success && data.llmOutput) {
        console.log('[ui.tsx] Received successful structured text response. Setting active flow.');
        setActiveFlow('structuredText');
        setStructuredTextPayload(data.llmOutput);
      }
    });

    return () => {
      handleProcessResponse();
    };
  }, []);
  // --- END ADDED Listener ---

  // --- ADDED: Listener for smart match results ---
  useEffect(() => {
    const handleSmartMatchResults = on('SMART_MATCH_RESULTS', (data: { mappedStyles: any[] }) => {
      console.log('[ui.tsx] Received SMART_MATCH_RESULTS:', data);
      setSmartMatchResults(data.mappedStyles);
      setCurrentView('smartMatchResults');
    });

    return () => {
      handleSmartMatchResults();
    };
  }, []);

  useEffect(() => {
    const handleApplyRelumePreset = on('APPLY_RELUME_PRESET', (data: any) => {
      console.log('[ui.tsx] Received APPLY_RELUME_PRESET:', data);
      const { desktop, mobile, fontFamily, namingConvention } = data;
      setSettings({ desktop, mobile });
      setFontFamily(fontFamily);
      if (namingConvention) {
        setNamingConvention(namingConvention);
      }
      setCurrentView('main');
    });

    return () => {
      handleApplyRelumePreset();
    };
  }, [setSettings, setFontFamily, setNamingConvention, setCurrentView]);

  // --- NEW: Listener for weight mapping requirement ---
  useEffect(() => {
    const handleWeightMappingRequired = on('TEXT_STYLE_WEIGHT_MAPPING_REQUIRED', (data: any) => {
      console.log('[ui.tsx] Received TEXT_STYLE_WEIGHT_MAPPING_REQUIRED:', data);
      // Store the current UPDATE_STYLES request data for later use
      setWeightMappingDialog({
        isOpen: true,
        data: data,
        originalRequest: {
          typeSystem: fineTunedStyles,
          selectedStyle,
          activeMode,
          namingConvention: namingConventionRef.current
        }
      });
    });

    return () => {
      handleWeightMappingRequired();
    };
  }, [fineTunedStyles, selectedStyle, activeMode]); // Include dependencies that are captured
  // --- END NEW Listener ---

  // --- NEW: Listener for variable mapping requirement ---
  useEffect(() => {
    const handleVariableMappingRequired = on('TYPOGRAPHY_VARIABLE_MAPPING_REQUIRED', (data: any) => {
      console.log('[ui.tsx] Received TYPOGRAPHY_VARIABLE_MAPPING_REQUIRED:', data);
      setVariableMappingDialog({
        isOpen: true,
        data: {
          detectedVariables: data.detectedVariables,
          typeSystemKeys: data.typeSystemKeys,
          originalRequest: data.originalRequest
        }
      });
    });

    return () => {
      handleVariableMappingRequired();
    };
  }, []); // No dependencies needed for this listener
  // --- END NEW Listener ---

  // --- NEW: Memoized and Filtered Font List ---
  const googleFontsSet = useMemo(() => new Set(googleFontsList.map(f => f.toLowerCase())), [googleFontsList]);

  const filteredAvailableFonts = useMemo(() => {
    if (showGoogleFonts) {
      return availableFonts; // Return all fonts if toggle is on
    }
    // Filter out Google Fonts, but always include "Inter"
    return availableFonts.filter(font => {
      const lowerCaseFont = font.toLowerCase();
      return lowerCaseFont === 'inter' || !googleFontsSet.has(lowerCaseFont);
    });
  }, [availableFonts, showGoogleFonts, googleFontsSet]);
  // --- END NEW ---

  // --- ADDED: Listener for INITIAL_FONTS to get Google Fonts list ---
  useEffect(() => {
    const handleInitialFonts = on('INITIAL_FONTS', (data: InitialFontsMessage) => {
      // This listener is now also in useFontState, but we need to grab googleFonts here
      if (data.googleFonts) {
        setGoogleFontsList(data.googleFonts);
        console.log(`[ui.tsx] Received ${data.googleFonts.length} Google Font family names.`);
      }
    });

    return () => {
      handleInitialFonts();
    };
  }, []);
  // --- END ADDED Listener ---

  // --- Conditional Rendering Logic ---
  if (currentView === 'landing') {
    return <LandingScreen setCurrentView={(view: 'landing' | 'main' | 'scanResults' | 'textInput' | 'textStyleAssignment' | 'designSystemImport' | 'smartMatchResults') => setCurrentView(view)} />;
  }
  /*
  if (currentView === 'frame') {
    return <FrameFlowScreen 
            setCurrentView={setCurrentView} 
            onScanComplete={handleFrameScanComplete} // Signature already updated
            apiKeyFromStorage={loadedApiKey} // <<< ADDED: Pass loaded API key
           />;
  }
  */
  // <<< ADDED: Conditional rendering for ScanResultsScreen >>>
  if (currentView === 'scanResults') {
    return <ScanResultsScreen 
            setCurrentView={(view: 'landing' | 'main' | 'scanResults') => setCurrentView(view)} 
            initialDetectedStyles={scannedFrameTextStyles || []} 
            targetSystemDefinition={explicitTargetSystemForScan || {}} // MODIFIED: Pass the explicit system
            apiKeyFromStorage={loadedApiKey} // <<< ADDED: Pass loaded API key
            namingConventionOptions={NAMING_CONVENTION_OPTIONS} // <<< ADDED: Pass naming convention options
            onApplyCompleteAndNavigating={handleApplyCompleteAndNavigate} // <<< ADDED: Pass callback
            onScanComplete={handleFrameScanComplete} // <<< ADDED: Pass scan handler
           />;
  }
  // <<< ADDED: Conditional rendering for new text input flow >>>
  if (currentView === 'textInput') {
    return <TextInputScreen 
            setCurrentView={(view: 'landing' | 'main' | 'scanResults' | 'textInput' | 'textStyleAssignment') => setCurrentView(view)} 
            // REMOVE: setUnformattedText={setUnformattedTextToStyle} 
            // REMOVE: setSelectedContentType={setUnformattedTextContentType}
            apiKeyFromStorage={loadedApiKey}
            // Props for ProcessUnformattedTextRequestEvent
            typeSystem={fineTunedStyles} 
            currentSelectedStyle={selectedStyle}
            currentShowSpecLabels={showSpecLabels}
            currentColorMode={colorMode} 
            currentAvailableFontsList={actualAvailableFontsList}
            currentBaseFontFamily={fontFamily}
            currentActiveScaleRatio={activeMode === 'desktop' ? desktop.scaleRatio : mobile.scaleRatio}
            currentActiveMode={activeMode}
           />;
  }
  if (currentView === 'textStyleAssignment') {
    // Log the content type when navigating to the assignment screen
    console.log('[TypographyUI] Navigating to TextStyleAssignmentScreen with content type:', unformattedTextContentType);
    return <TextStyleAssignmentScreen 
            setCurrentView={(view: 'landing' | 'main' | 'scanResults' | 'textInput' | 'textStyleAssignment') => setCurrentView(view)} 
            unformattedText={unformattedTextToStyle}
            // typographySystem={fineTunedStyles} // Pass the current system for styling options
            // For now, let's use a simplified typography system or mock, as fineTunedStyles might be complex
            // We need to ensure typographySystem prop is correctly handled by TextStyleAssignmentScreen
            // For the POC, we can pass an empty object or a minimal one.
            typographySystem={fineTunedStyles || {}} // Or pass a more appropriate initial/default value
            contentType={unformattedTextContentType} // <<< ADDED: Pass content type
            // Pass other necessary props from TypographyUI if needed later
           />;
  }
  if (currentView === 'designSystemImport') {
    return <DesignSystemImportScreen 
            setCurrentView={(view: 'landing' | 'main' | 'scanResults' | 'textInput' | 'textStyleAssignment' | 'designSystemImport' | 'smartMatchResults') => setCurrentView(view)} 
            emit={emit}
            namingConventionOptions={NAMING_CONVENTION_OPTIONS}
            apiKeyFromStorage={loadedApiKey} // <<< ADDED: Pass loaded API key
            onApplyCompleteAndNavigating={handleApplyCompleteAndNavigate} // <<< ADDED: Pass callback for value transfer
           />;
  }
  if (currentView === 'smartMatchResults') {
    return <SmartMatchResultsScreen
            mappedStyles={smartMatchResults}
            onApply={(headlineWeight: string) => {
              console.log('Applying styles with headline weight:', headlineWeight);
              emit('APPLY_SMART_MATCH_STYLES', {
                mappedStyles: smartMatchResults,
                headlineWeight: headlineWeight
              });
              setCurrentView('main');
            }}
           />;
  }
  if (currentView === 'library') {
    return <LibraryScreen
            setCurrentView={setCurrentView}
            IconComponent={Icon}
            savedPresets={savedPresets}
            setSavedPresets={setSavedPresetsWithPersistence}
            onLoadPreset={handleLoadPreset}
           />;
  }
  // --- End Conditional Rendering Logic ---

  // Ensure selectedSpecimenPreset is valid if it was previously "Specimen Full"
  useEffect(() => {
    if (selectedSpecimenPreset === "Specimen Compact" || selectedSpecimenPreset === "Specimen Waterfall") {
      setSelectedSpecimenPreset("Specimen");
      // Also update the internal selectedLayout if it was linked to "Specimen Full"
      // This logic might already be handled by the dropdown onClick, but good to be safe.
      setSelectedLayout("specimenCompact"); 
    }
  }, [selectedSpecimenPreset, setSelectedLayout]); // Add setSelectedLayout to dependencies

  // --- ADDED: Dedicated useEffect for clearing custom names ONLY when naming convention changes ---
  useEffect(() => {
    if (currentView !== 'main') return;
    
    // This effect should ONLY run when namingConvention changes
    console.log(`[ui.tsx] 🏷️ Naming convention changed to: ${namingConvention}, clearing custom names`);
    
    // Clear all custom names when switching naming conventions
    const clearedStyles: TypographySystem = {};
    Object.keys(fineTunedStyles).forEach(key => {
      const style = fineTunedStyles[key];
      if (style) {
        clearedStyles[key] = {
          ...style,
          customName: undefined // Clear custom name
        };
      }
    });
    
    setFineTunedStyles(clearedStyles);
  }, [namingConvention, currentView]); // ONLY triggered by naming convention changes
  // --- END ADDED ---

  // Recalculate and reset the entire type system when primary controls change.
  useEffect(() => {
    if (currentView !== 'main') {
      return; 
    }
    console.log(`[ui.tsx] Controls changed, recalculating styles. Mode: ${activeMode}`);
    
    // 🔧 FIX: ALWAYS preserve existing custom names AND textCase overrides during recalculations
    const existingCustomNames: { [key: string]: string } = {};
    const existingTextCaseOverrides: { [key: string]: string } = {};
    Object.keys(fineTunedStyles).forEach(key => {
      const style = fineTunedStyles[key];
      if (style?.customName) {
        existingCustomNames[key] = style.customName;
      }
      if (style?.textCase && style.textCase !== 'Original') {
        existingTextCaseOverrides[key] = style.textCase;
      }
    });
    
    console.log(`[ui.tsx] Recalculation: Preserving ${Object.keys(existingCustomNames).length} custom names and ${Object.keys(existingTextCaseOverrides).length} textCase overrides`);
    
    const dynamicAnchors = getDynamicAnchors();
    const newTypeSystem = calculateStyles({
      modeSettings: settings[activeMode],
      fontFamily: getEffectiveFontFamily(), // Use effective font (preview or committed)
      fontStyle: selectedStyle,
      lineHeightCurve,
      letterSpacingCurve,
      availableStyleAnchors: dynamicAnchors,
      secondaryFontFamily: secondaryFontEnabled ? getEffectiveSecondaryFontFamily() : undefined,
      secondaryFontStyle: secondaryFontEnabled ? secondarySelectedStyle : undefined,
    });
    
    // 🔧 FIX: ALWAYS merge back custom names AND textCase overrides during recalculations 
    if (Object.keys(existingCustomNames).length > 0) {
      Object.keys(existingCustomNames).forEach(key => {
        if (newTypeSystem[key]) {
          newTypeSystem[key] = {
            ...newTypeSystem[key],
            customName: existingCustomNames[key]
          };
        }
      });
      console.log(`[ui.tsx] Recalculation: Restored ${Object.keys(existingCustomNames).length} custom names`);
    }
    
    // 🎯 CRITICAL: Restore textCase overrides from grid
    if (Object.keys(existingTextCaseOverrides).length > 0) {
      Object.keys(existingTextCaseOverrides).forEach(key => {
        if (newTypeSystem[key]) {
          newTypeSystem[key] = {
            ...newTypeSystem[key],
            textCase: existingTextCaseOverrides[key]
          };
        }
      });
      console.log(`[ui.tsx] Recalculation: Restored ${Object.keys(existingTextCaseOverrides).length} textCase overrides: ${Object.keys(existingTextCaseOverrides).map(k => `${k}→${existingTextCaseOverrides[k]}`).join(', ')}`);
    }
    
    setFineTunedStyles(newTypeSystem);
  }, [
    // Dependencies that should trigger a full recalculation (REMOVED namingConvention)
    settings,
    getEffectiveFontFamily, // Use effective font instead of just fontFamily
    selectedStyle,
    lineHeightCurve,
    letterSpacingCurve,
    currentView,
    activeMode,
    secondaryFontEnabled, getEffectiveSecondaryFontFamily, secondarySelectedStyle
    // NOTE: namingConvention removed from dependencies - handled by dedicated useEffect above
  ]);

  // This effect updates the preview when styles change.
  useEffect(() => {
    if (!previewExists || currentView !== 'main') {
      return;
    }

    if (debounceTimer) clearTimeout(debounceTimer);

    const newTimer = window.setTimeout(() => {
        console.log(`[ui.tsx] Styles changed, updating preview. Baseline grid applied: ${roundingGridSize > 0}`);
        // CRITICAL: Apply grid font source mappings before sending to canvas
        const systemWithMappings = applyGridFontSourceMappings(fineTunedStyles);
        const systemToSend = roundingGridSize > 0 ? applyRoundingToSystem(systemWithMappings, roundingGridSize) : systemWithMappings;
        
        emit("UPDATE_PREVIEW", {
            typeSystem: systemToSend,
            selectedStyle,
            showSpecLabels,
            styleVisibility, // <<< ADDED: Ensure visibility state is always included
            availableStyles,
            activeMode,
            activeScaleRatio: activeMode === 'desktop' ? desktop.scaleRatio : mobile.scaleRatio,
            namingConvention, // ADDED: Include naming convention
            showGrid: roundingGridSize > 0, // ADDED: Include grid overlay state
            roundingGridSize, // ADDED: Include grid size
            lineHeightUnit, // FIXED: Include line height unit
            // CRITICAL: Include font parameters for decorative elements
            baseFontFamily: getEffectiveFontFamily(),
            secondaryFontFamily: secondaryFontEnabled ? getEffectiveSecondaryFontFamily() : undefined,
            secondaryFontStyle: secondaryFontEnabled ? getEffectiveSecondaryWeight() : undefined,
        } as UpdatePreviewRequest);
    }, 0); // A small debounce
    
    setDebounceTimer(newTimer as any as number);

  }, [
    fineTunedStyles, // Main trigger
    // Other dependencies for the emit payload
    previewExists,
    currentView,
    roundingGridSize,
    selectedStyle,
    showSpecLabels,
    styleVisibility, // <<< ADDED: Add visibility to dependency array
    availableStyles,
    activeMode,
    desktop.scaleRatio,
    mobile.scaleRatio,
    applyRoundingToSystem,
    applyGridFontSourceMappings // CRITICAL: Add grid font source mapping function
  ]);

  // Effect to auto-hide/show styles based on naming convention
  useEffect(() => {
    if (currentView !== 'main') return;

    const newVisibility: { [key: string]: boolean } = {};
    const usedNames = new Set<string>();
    const sortedKeys = Object.keys(fineTunedStyles).sort((a, b) => (TYPOGRAPHY_SCALE_POINTS[b] ?? 0) - (TYPOGRAPHY_SCALE_POINTS[a] ?? 0));

    for (const key of sortedKeys) {
        const conventionName = getConventionName(key, namingConvention);
        if (conventionName && !usedNames.has(conventionName)) {
            usedNames.add(conventionName);
            newVisibility[key] = true;
        } else {
            newVisibility[key] = false;
        }
    }
    setStyleVisibility(newVisibility);
  }, [namingConvention, currentView]); // REMOVED: fineTunedStyles dependency to prevent loops

  // --- NEW: Weight Mapping Dialog Handler ---
  const handleWeightMappingSubmit = useCallback((mapping: { weightMapping: { [key: string]: string }; selectedSizeGroups: string[] }) => {
    console.log('[ui.tsx] Submitting weight mapping:', mapping);
    emit('APPLY_TEXT_STYLE_WEIGHT_MAPPING', {
      weightMapping: mapping.weightMapping,
      selectedSizeGroups: mapping.selectedSizeGroups,
      originalRequest: weightMappingDialog.originalRequest
    });
    setWeightMappingDialog({ isOpen: false, data: null, originalRequest: null });
    setActiveLoadingCTA('update'); // Show loading state
  }, [weightMappingDialog.originalRequest]);

  const handleWeightMappingCancel = useCallback(() => {
    setWeightMappingDialog({ isOpen: false, data: null, originalRequest: null });
    setActiveLoadingCTA(null); // Clear loading state
  }, []);
  // --- END NEW Handler ---

  // --- NEW: Reset Grid Overrides Function ---
  const handleResetGridOverrides = useCallback(() => {
    console.log('[ui.tsx] Resetting all grid overrides to calculated values');
    
    // 1. Reset style font source mappings to default
    const defaultStyleFontSources: { [key: string]: 'primary' | 'secondary' } = {
      // Default mapping: headings use secondary font, text styles use primary font
      display: 'secondary',
      h1: 'secondary', 
      h2: 'secondary',
      h3: 'secondary',
      h4: 'secondary',
      h5: 'secondary',
      h6: 'secondary',
      textLarge: 'primary',
      textMain: 'primary',
      textSmall: 'primary',
      micro: 'primary',
    };
    setStyleFontSources(defaultStyleFontSources);
    console.log('[ui.tsx] 🔧 Reset: Restored default font source mappings');
    
    // 2. Recalculate clean typography system (this will restore calculated values)
    const dynamicAnchors = getDynamicAnchors();
    const effectivePrimaryFont = getEffectiveFontFamily();
    const effectiveSecondaryFont = secondaryFontEnabled ? getEffectiveSecondaryFontFamily() : undefined;
    
    const freshTypeSystem = calculateStyles({
      modeSettings: settings[activeMode],
      fontFamily: effectivePrimaryFont,
      fontStyle: getEffectiveWeight(),
      lineHeightCurve,
      letterSpacingCurve,
      availableStyleAnchors: dynamicAnchors,
      secondaryFontFamily: effectiveSecondaryFont,
      secondaryFontStyle: secondaryFontEnabled ? getEffectiveSecondaryWeight() : undefined,
    });
    
    // 3. Apply default font source mappings to the fresh system
    Object.keys(defaultStyleFontSources).forEach(styleKey => {
      if (freshTypeSystem[styleKey]) {
        const source = defaultStyleFontSources[styleKey] as 'primary' | 'secondary';
        const targetFontFamily = source === 'primary' ? effectivePrimaryFont : effectiveSecondaryFont;
        if (targetFontFamily) {
          const mainWeight = source === 'primary' ? getEffectiveWeight() : getEffectiveSecondaryWeight();
          freshTypeSystem[styleKey] = {
            ...freshTypeSystem[styleKey],
            fontFamily: targetFontFamily,
            fontStyle: mainWeight
          };
        }
      }
    });
    
    console.log('[ui.tsx] 🔧 Reset: Generated fresh typography system with default font mappings');
    setFineTunedStyles(freshTypeSystem);
    
    // 4. Clear manual edits flag
    setHasManualGridEdits(false);
    console.log('[ui.tsx] 🔧 Reset: Cleared manual edits flag');
   }, [
     fineTunedStyles,
     setStyleFontSources,
     getDynamicAnchors,
     getEffectiveFontFamily,
     getEffectiveSecondaryFontFamily,
     getEffectiveWeight,
     getEffectiveSecondaryWeight,
     settings,
     activeMode,
     lineHeightCurve,
     letterSpacingCurve,
     secondaryFontEnabled,
     calculateStyles
   ]);

  // --- NEW: Variable Mapping Dialog Handler ---
  const handleVariableMappingSubmit = useCallback((mapping: { variableMapping: any; originalRequest: any }) => {
    console.log('[ui.tsx] Submitting variable mapping:', mapping);
    emit('APPLY_TYPOGRAPHY_VARIABLE_MAPPING', {
      variableMapping: mapping.variableMapping,
      originalRequest: mapping.originalRequest
    });
    setVariableMappingDialog({ isOpen: false, data: null });
    setActiveLoadingCTA('update'); // Show loading state
  }, []);

  const handleVariableMappingCancel = useCallback(() => {
    setVariableMappingDialog({ isOpen: false, data: null });
    setActiveLoadingCTA(null); // Clear loading state
  }, []);
  // --- END NEW Handler ---

  // --- NEW: Unified Update Dialog Handler ---
  const handleUnifiedUpdateSubmit = useCallback((mapping: { 
    variableMapping: any; 
    weightMapping: any; 
    selectedWeightGroups: string[];
    newVariables?: any;
  }) => {
    console.log('[ui.tsx] Submitting unified update:', mapping);
    emit('APPLY_UNIFIED_UPDATE', {
      variableMapping: mapping.variableMapping,
      newVariables: mapping.newVariables,
      weightMapping: mapping.weightMapping,
      selectedWeightGroups: mapping.selectedWeightGroups,
      originalRequest: unifiedUpdateDialog.data.originalRequest
    });
    setUnifiedUpdateDialog({ isOpen: false, data: null });
    setActiveLoadingCTA('update'); // Show loading state
  }, [unifiedUpdateDialog.data]);

  const handleUnifiedUpdateCancel = useCallback(() => {
    setUnifiedUpdateDialog({ isOpen: false, data: null });
    setActiveLoadingCTA(null); // Clear loading state
  }, []);
  // --- END NEW Handler ---

  // --- NEW: Unified Update Event Listener ---
  useEffect(() => {
    const handleUnifiedUpdateRequired = on('UNIFIED_UPDATE_REQUIRED', (data: any) => {
      console.log('[ui.tsx] Received UNIFIED_UPDATE_REQUIRED:', data);
      setUnifiedUpdateDialog({
        isOpen: true,
        data: data
      });
    });

    return () => {
      handleUnifiedUpdateRequired();
    };
  }, []); // No dependencies needed for this listener
  // --- END NEW Listener ---

  // --- NEW: Weight Mapping Dialog Component ---
  if (weightMappingDialog.isOpen && weightMappingDialog.data) {
    return (
      <WeightMappingScreen 
        data={weightMappingDialog.data}
        onSubmit={handleWeightMappingSubmit}
        onCancel={handleWeightMappingCancel}
      />
    );
  }

  // --- NEW: Variable Mapping Dialog Component ---
  if (variableMappingDialog.isOpen && variableMappingDialog.data) {
    return (
      <VariableMappingScreen 
        data={variableMappingDialog.data}
        onSubmit={handleVariableMappingSubmit}
        onCancel={handleVariableMappingCancel}
      />
    );
  }
  // --- END NEW Component ---

  // --- NEW: Unified Update Dialog Component ---
  if (unifiedUpdateDialog.isOpen && unifiedUpdateDialog.data) {
    return (
      <UnifiedUpdateScreen 
        data={unifiedUpdateDialog.data}
        onSubmit={handleUnifiedUpdateSubmit}
        onCancel={handleUnifiedUpdateCancel}
      />
    );
  }
  // --- END NEW Component ---

  return (
    <GeneratorScreen
      {...{
        currentView,
        setCurrentView,
        activeMode,
        setActiveMode,
        setPreviewExists,
        mainContentRef,
        openSections,
        toggleSection,
        fontFamily,
        setFontFamily,
        availableFonts: filteredAvailableFonts, // <<< UPDATED: Pass filtered list
        availableStyles,
        selectedStyle,
        setSelectedStyle,
        actualAvailableFontsList,
        
        // Secondary font props
        secondaryFontEnabled,
        setSecondaryFontEnabled,
        secondaryFontLinked,
        setSecondaryFontLinked,
        toggleSecondaryFontLinked,
        secondaryWeightLinked,
        setSecondaryWeightLinked,
        toggleSecondaryWeightLinked,
        secondaryFontFamily,
        setSecondaryFontFamily,
        secondarySelectedStyle,
        setSecondarySelectedStyle,
        secondaryAvailableStyles,
        
        // Preview functionality
        previewFontFamily,
        isPreviewMode,
        startFontPreview,
        stopFontPreview,
        commitPreviewFont,
        getEffectiveFontFamily,
        
        // Weight preview functionality
        previewWeight,
        isWeightPreviewMode,
        startWeightPreview,
        stopWeightPreview,
        commitPreviewWeight,
        getEffectiveWeight,
        
        // Secondary preview functionality
        previewSecondaryFontFamily,
        isSecondaryPreviewMode,
        startSecondaryFontPreview,
        stopSecondaryFontPreview,
        commitSecondaryPreviewFont,
        getEffectiveSecondaryFontFamily,
        
        // Secondary weight preview functionality
        previewSecondaryWeight,
        isSecondaryWeightPreviewMode,
        startSecondaryWeightPreview,
        stopSecondaryWeightPreview,
        commitSecondaryPreviewWeight,
        getEffectiveSecondaryWeight,
        
        // Pass the grid font source mapping helper
        applyGridFontSourceMappings,
        
        emit,
        desktop: settings.desktop,
        mobile: settings.mobile,
        setSettings,
        textMainSliderDotValues,
        ratioSliderDotValues,
        getScaleRatioDisplayText,
        lineHeightCurve,
        setLineHeightCurve,
        headlineDotValues,
        textLineHeightDotValues,
        letterSpacingCurve,
        setLetterSpacingCurve,
        letterSpacingDotValues,
        fineTunedStyles,
        roundingGridSize,
        setRoundingGridSize,
        lineHeightUnit,
        setLineHeightUnit,
        TYPOGRAPHY_SCALE_POINTS,
        getDisplayUIName,
        handleFineTuneChange,
        handleGridKeyDown,
        handleSelectOrResetClick, // <<< ADDED
        openGridFontStyleDropdownKey,
        setOpenGridFontStyleDropdownKey,
        gridDropdownsRef,
        styleVisibility,
        setStyleVisibility,
        textSelectionButtonMode, // <<< ADDED
        setTextSelectionButtonMode, // <<< ADDED
        showGoogleFonts,
        setShowGoogleFonts,
        isRoundingDropdownOpen,
        setIsRoundingDropdownOpen,
        roundingDropdownRef,
        activeLoadingCTA,
        isSpecimenLayoutListOpen,
        setIsSpecimenLayoutListOpen,
        selectedSpecimenPreset,
        setSelectedSpecimenPreset,
        specimenPresetOptions,
        selectedLayout,
        setSelectedLayout,
        isTextPresetListOpen,
        setIsTextPresetListOpen,
        textPresetDropdownContainerRef,
        selectedTextPreset,
        setSelectedTextPreset,
        textPresetOptions,
        setWaterfallText,
        colorMode,
        setColorMode,
        showSpecLabels,
        setShowSpecLabels,
        previewExists,
        applyRoundingToSystem,
        handleGeneratePreview,
        handleCreateStyles,
        handleUpdateStyles, // <<< ADDED
        handleGenerateSpecimen,
        specimenLayoutDropdownContainerRef,
        IconComponent: Icon,
        RangeSliderComponent: RangeSlider,
        CustomSingleSliderComponent: CustomSingleSlider,
        activeFlow, // <<< ADDED
        isStylesDropdownOpen, // <<< ADDED
        setIsStylesDropdownOpen, // <<< ADDED
        selectedStylesAction, // <<< ADDED
        setSelectedStylesAction, // <<< ADDED
        stylesDropdownContainerRef, // <<< ADDED
        isExportDropdownOpen, // <<< ADDED
        setIsExportDropdownOpen, // <<< ADDED
        exportDropdownContainerRef, // <<< ADDED
        namingConvention,
        setNamingConvention,
        namingConventionOptions: NAMING_CONVENTION_OPTIONS,
        getSliderAnchorLabels,
        handleSliderAnchorAdjustment,
        styleFontSources,
        onStyleFontSourceChange,
        onStyleWeightChange,
        handleResetGridOverrides,
        hasManualGridEdits,
        onSavePreset: handleSavePreset // Pass the save preset handler
      }}
    />
  );
}

  // *** Apply baseline grid to line heights only (preserve calculated font sizes and letter spacing) ***
  const applyRoundingToSystem = (system: TypographySystem, gridSize: number = 4): TypographySystem => {
      const roundedSystem: TypographySystem = {};
      for (const [key, style] of Object.entries(system)) {
          if (!style) continue;
          
          // Keep original calculated font size (DO NOT round)
          const originalSize = style.size ?? 0;
          
          // Round line height to baseline grid (pixel-based, not percentage-based)
          const lineHeightInPixels = originalSize * (style.lineHeight ?? 1.2);
          const roundedLineHeightPixels = Math.round(lineHeightInPixels / gridSize) * gridSize;
          const roundedLineHeight = roundedLineHeightPixels / originalSize;
          
          // Preserve letterSpacing exactly as set (no rounding in baseline mode)
          const preservedLetterSpacing = style.letterSpacing ?? 0;

          roundedSystem[key] = {
              ...style,
              size: originalSize, // Keep original calculated size
              lineHeight: roundedLineHeight, // Only round line height for baseline grid
              letterSpacing: preservedLetterSpacing,
          };
      }
      return roundedSystem;
  };

  // Initialize UI
  export default function () {
    document.body.innerHTML = '<div id="app"></div>';
    document.body.style.margin = "0";
    document.body.style.padding = "0";
    document.body.style.height = "100vh";
    document.body.style.overflow = "hidden"; // Ensure this is UNCOMMENTED

    const app = document.getElementById("app");
    if (app) {
      render(<TypographyUI />, app);
    }
  }
  // Force update
  console.log("test")