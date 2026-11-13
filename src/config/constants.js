// src/config/constants.js

export const EDGE_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.2210.91";

export const WHATSAPP_INJECTED_JS = `
  // 1. Code yako ya zamani ya kuficha bango la download
  const observer = new MutationObserver((mutations, obs) => {
      const downloadBanner = document.querySelector('div[data-testid="banner-download-desktop"]');
      if (downloadBanner) {
          downloadBanner.style.display = 'none';
      }
  });

  observer.observe(document.body, {
      childList: true,
      subtree: true
  });

  // 2. WEKA CODE ZAKO MPYA HAPA CHINI
  console.log("Code zangu mpya zimeanza kufanya kazi!");
  
  // Mfano: Code nyingine yoyote ya JS unayotaka i-run ndani ya WhatsApp Web
  
  true;
`;
