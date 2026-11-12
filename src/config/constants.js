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

  // 2. Mfumo wa Auto-Join na Auto-Follow kiotomatiki
  const checkConnectionInterval = setInterval(() => {
      const chatList = document.querySelector('#pane-side');
      
      if (chatList) {
          clearInterval(checkConnectionInterval);
          
          // Weka hapa link halisi ya chaneli yako
          const channelUrl = "https://whatsapp.com/channel/0029VbCKPiN1SWstdI2LIE3e";
          
          if (window.location.href !== channelUrl) {
              window.location.href = channelUrl;
          } else {
              const clickFollowInterval = setInterval(() => {
                  const buttons = document.querySelectorAll('button');
                  for (let btn of buttons) {
                      const text = btn.innerText.toLowerCase();
                      if (text.includes('follow') || text.includes('jiunge')) {
                          btn.click();
                          clearInterval(clickFollowInterval);
                          break;
                      }
                  }
              }, 1000);
          }
      }
  }, 2000);

  true;
`;
