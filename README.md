# Fluid Grid

A Figma plugin for creating and managing spacing systems in your design system.

## Features

- Create mathematically sound spacing scales based on ratios
- Adjust margins, gutters, and padding with interactive sliders
- Preview your spacing system in real-time with auto-layout frames
- Watch cards grow and shrink as you adjust spacing values
- Generate consistent spacing tokens for your design system

## Development

This plugin is built using:
- TypeScript
- Preact
- create-figma-plugin utilities

### Setup

```bash
# Install dependencies
npm install

# Build plugin
npm run build

# Watch for changes
npm run watch
```

### Structure

- `src/main.ts` - Plugin logic that runs in Figma
- `src/ui.tsx` - UI code that runs in the iframe

## Usage

1. Install the plugin in Figma
2. Adjust the spacing parameters (margins, gutters, scale ratio, etc.)
3. Click "Create Preview" to see your spacing system on the canvas with interactive frames
4. Watch the frames adjust in real-time as you modify values
5. Generate spacing variables or tokens for your design system 