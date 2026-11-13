// src/config/index.js
import { EDGE_USER_AGENT } from './constants';
import { injectUI } from './UI';

// Kusanya script zote za JS kuwa moja
export const COMBINED_WHATSAPP_JS = `
  (function() {
      try {
          ${injectUI}
      } catch (e) {
          console.error("Error injecting WhatsApp UI scripts: ", e);
      }
  })();
  true;
`;

export { EDGE_USER_AGENT };
