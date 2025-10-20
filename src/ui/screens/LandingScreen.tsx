import { h, Fragment } from "preact";
import { useState, useCallback } from "preact/hooks"; // Added useCallback
import { emit, on } from "@create-figma-plugin/utilities";
import { Icon } from "../components/Icon";
import { TargetedEvent } from 'preact/compat'; // <<< ADD IMPORT HERE

interface LandingScreenProps {
  setCurrentView: (view: 'landing' | 'main' | 'scanResults' | 'textInput' | 'textStyleAssignment' | 'designSystemImport') => void;
  // Add other props to pass data to the main UI if needed for different flows
}

export function LandingScreen({ setCurrentView }: LandingScreenProps) {
  const handleOptionClick = useCallback((flow: 'specimen' | 'frame' | 'text' | 'designSystem', event?: TargetedEvent<HTMLElement, MouseEvent>) => {
    if (event) {
      event.stopPropagation(); // Stop the event from bubbling up
      event.preventDefault();  // Prevent any default action too, just in case
    }
    console.log(`[LandingScreen] Option clicked: ${flow}`);
    if (flow === 'frame') {
      setCurrentView('scanResults');
    } else if (flow === 'designSystem') {
      setCurrentView('designSystemImport');
    } else if (flow !== 'text') {
      setCurrentView('main');
    }
    // For 'text', setCurrentView is handled directly in the onClick for that specific option.
    // Potentially emit an event here if the main UI needs to react before full render
    // emit('LANDING_OPTION_SELECTED', { flow }); 
  }, [setCurrentView]);

  return (
    <Fragment>
      {/* Header (Reused - ui.tsx will handle conditional rendering of its parts) */}
      {/* Footer (Reused - ui.tsx will handle conditional rendering of its parts) */}

      {/* Main Content for Landing Screen */}
      <div class="main-content"> {/* Standard main content wrapper */}
        {/* Intro Wrap - Styled to match Figma node 1027527:8299 */}
        <div
          className="landing-intro-wrap"
        >
          {/* Header Logo section */}
          <div
            className="landing-header-logo-group"
          >
            <Icon name="logo" size={72} />
          </div>

          {/* Header Text section */}
          <div
            className="landing-header-text-group"
          >
            <p
              className="landing-intro-text" // Styles for this class are in ui-styles.css
              style={{ color: "var(--text-secondary)" }}
            >
              Create consistent spacing systems with ratio-based scales. Adjust margins, gutters, and spacing values with live preview.
            </p>
          </div>
        </div>

        {/* Option: Create Fluid Grid */}
        <div class="section landing-option-section">
          <div className="section-header" onClick={(e) => handleOptionClick('specimen', e)}>
            <div class="section-header-titles-container">
              <span class="section-title">Create Fluid Grid</span>
            </div>
            <div className="icon-wrap-right">
              <Icon name="navigate-forward-24" size={24} />
            </div>
          </div>
        </div>

        {/* Option: Start from Selected Frame (Inactive) */}
        <div class="section landing-option-section" style={{ pointerEvents: 'none' }}>
          <div className="section-header">
            <div class="section-header-titles-container">
              <span class="section-title" style={{ color: 'var(--text-inactive)' }}>Scan existing frame</span>
            </div>
            <div className="icon-wrap-right" style={{ color: 'var(--text-inactive)' }}>
              <Icon name="navigate-forward-24" size={24} />
            </div>
          </div>
        </div>

        {/* Option: Import spacing tokens (Inactive) */}
        <div class="section landing-option-section" style={{ pointerEvents: 'none' }}>
          <div className="section-header">
            <div class="section-header-titles-container">
              <span class="section-title" style={{ color: 'var(--text-inactive)' }}>Import spacing tokens</span>
            </div>
            <div className="icon-wrap-right" style={{ color: 'var(--text-inactive)' }}>
              <Icon name="navigate-forward-24" size={24} />
            </div>
          </div>
        </div>

        {/* Option: Start from design system (Inactive) */}
        <div class="section landing-option-section" style={{ pointerEvents: 'none' }}>
          <div className="section-header">
            <div class="section-header-titles-container">
              <span class="section-title" style={{ color: 'var(--text-inactive)' }}>Start from design system</span>
            </div>
            <div className="icon-wrap-right" style={{ color: 'var(--text-inactive)' }}>
              <Icon name="navigate-forward-24" size={24} />
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="footer-fixed">
        <div className="footer-row footer-bottom-row">
          <div className="footer-button-group footer-secondary-button-group">
            <button className="button-secondary-new" onClick={() => console.log("Get Pro clicked")}>
              Get Pro
            </button>
            <button className="button-secondary-new" onClick={() => console.log("Docs clicked")}>
              Docs
            </button>
          </div>
          <button className="button-secondary-new with-icon" onClick={() => console.log("Feedback clicked")}>
            <Icon name="comment-small-24" size={24} />
            Feedback
          </button>
        </div>
      </div>
    </Fragment>
  );
} 