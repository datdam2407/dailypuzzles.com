import svg from './brain.svg?raw';

// The favicon and small header/footer marks share one inlined, local SVG.
export const mark = `data:image/svg+xml,${encodeURIComponent(svg.trim())}`;
