import { h, ComponentType } from "preact";
import { useAppStore } from "../store/appStore";
// import { StateUpdater } from "preact/hooks"; // No longer directly using StateUpdater type

// Assuming IconProps is defined elsewhere (e.g., in ui.tsx or a shared types file)
interface IconProps { name: string; size: number; className?: string; }

type CurrentViewType = 'landing' | 'main' | 'frame' | 'scanResults' | 'textInput' | 'textStyleAssignment' | 'designSystemImport' | 'smartMatchResults' | 'library';
type ActiveModeType = 'desktop' | 'mobile';

// Define more explicit function types for state setters
type CurrentViewSetter = (value: CurrentViewType | ((prevState: CurrentViewType) => CurrentViewType)) => void;
type ActiveModeSetter = (value: ActiveModeType | ((prevState: ActiveModeType) => ActiveModeType)) => void;
type BooleanSetter = (value: boolean | ((prevState: boolean) => boolean)) => void;

export interface HeaderTabsSectionProps {
  currentView: CurrentViewType;
  setCurrentView: CurrentViewSetter;
  activeMode: ActiveModeType;
  setActiveMode: ActiveModeSetter;
  setPreviewExists: BooleanSetter; // When mode changes, preview is reset
  IconComponent: ComponentType<IconProps>;
  onSavePreset?: () => void; // Handler for save preset functionality
}

export function HeaderTabsSection({
  currentView,
  setCurrentView,
  activeMode,
  setActiveMode,
  setPreviewExists,
  IconComponent,
  onSavePreset,
}: HeaderTabsSectionProps) {
  return (
    <div class="header-tabs-section">
      {/* This row now contains Typography label, icon, AND Desktop/Mobile toggle */}
      <div class="tab-row">
        <div class="header-title-group"> 
          {currentView === 'main' && (
            <button 
              className="ghost-button"
              onClick={() => {
                const prev = useAppStore.getState().popPrevious();
                setCurrentView((prev as any) || 'landing');
              }} 
              aria-label="Back to landing screen"
            >
              <IconComponent name="return-24" size={24} />
            </button>
          )}
          <button 
            className="ghost-button"
            onClick={() => {
              console.log('Browse presets clicked');
              setCurrentView('library');
            }}
            aria-label="Browse presets"
          >
            <IconComponent name="true" size={24} />
          </button>
          <button 
            className="ghost-button"
            onClick={() => {
              if (onSavePreset) {
                onSavePreset();
              } else {
                console.log('Save preset clicked - no handler provided');
              }
            }} 
            aria-label="Save preset"
          >
            <IconComponent name="save-24" size={24} />
          </button>
        </div>
        {currentView === 'main' && (
          <div class="tabs-container"> {/* MOVED Desktop/Mobile toggle here */}
            <button
              class={`tab-button ${activeMode === 'desktop' ? 'active' : ''}`}
              onClick={() => {
                setActiveMode('desktop');
                setPreviewExists(false);
              }}
            >
              Desktop
            </button>
            <button
              class={`tab-button ${activeMode === 'mobile' ? 'active' : ''}`}
              onClick={() => {
                setActiveMode('mobile');
                setPreviewExists(false);
              }}
            >
              Mobile
            </button>
          </div>
        )}
      </div>
    </div>
  );
} 