// src/config/zoom.js
export const FIXED_ZOOM_JS = `
  const meta = document.createElement('meta');
  meta.name = 'viewport';
  meta.content = 'width=device-width, initial-scale=0.85, maximum-scale=0.85, user-scalable=no';
  document.getElementsByTagName('head')[0].appendChild(meta);

  const style = document.createElement('style');
  style.innerHTML = \`
      body {
          zoom: 85%;
          touch-action: pan-x pan-y;
      }
  \`;
  document.head.appendChild(style);
  true;
`;
