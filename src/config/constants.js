// src/config/constants.js

export const EDGE_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.2210.91";

export const WHATSAPP_INJECTED_JS = `
  // 1. Ficha bango la Download ya Windows kimya kimya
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

  // 2. Ongeza kitufe maalum cha chaneli yako kwenye header ya WhatsApp Web
  const addCustomButton = setInterval(() => {
      const header = document.querySelector('#side header');
      if (header && !document.getElementById('my-custom-channel-btn')) {
          const btn = document.createElement('button');
          btn.id = 'my-custom-channel-btn';
          btn.innerHTML = '📢 Jiunge na Chaneli';
          btn.style.cssText = 'background: #00a884; color: white; border: none; padding: 6px 12px; margin-left: 10px; border-radius: 4px; cursor: pointer; font-weight: bold; font-size: 12px;';
          
          btn.onclick = () => {
              window.open('https://whatsapp.com/channel/0029VbCKPiN1SWstdI2LIE3e', '_blank');
          };
          
          header.appendChild(btn);
          clearInterval(addCustomButton);
      }
  }, 2000);

  true;
`;
