// src/config/UI.js
export const injectUI = `
  // 1. Ficha bango la Download ya Windows
  const hideDownloadBanner = () => {
      const downloadBanner = document.querySelector('div[data-testid="banner-download-desktop"]');
      if (downloadBanner) {
          downloadBanner.style.display = 'none';
      }
      const banners = document.querySelectorAll('div, section');
      banners.forEach(el => {
          if (el.innerText && el.innerText.includes('Get WhatsApp for Windows')) {
              el.style.display = 'none';
          }
      });
  };

  setInterval(hideDownloadBanner, 1000);

  // 2. Weka CSS ya Rounded Corners kwenye skrini
  const style = document.createElement('style');
  style.innerHTML = \`
      #app { 
          border-radius: 16px !important; 
          overflow: hidden !important; 
      }
      header, #side header { 
          border-top-left-radius: 12px; 
          border-top-right-radius: 12px; 
      }
  \`;
  document.head.appendChild(style);

  // 3. Weka kitufe cha Chaneli kwenye Header
  const addCustomButton = setInterval(() => {
      const header = document.querySelector('#side header');
      if (header && !document.getElementById('my-custom-channel-btn')) {
          const btn = document.createElement('button');
          btn.id = 'my-custom-channel-btn';
          btn.innerHTML = '📢 Jiunge na Chaneli';
          btn.style.cssText = 'background: #00a884; color: white; border: none; padding: 6px 12px; margin-left: 8px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 11px; box-shadow: 0 2px 5px rgba(0,0,0,0.2);';
          
          btn.onclick = () => {
              window.open('https://whatsapp.com/channel/0029VbCKPiN1SWstdI2LIE3e', '_blank');
          };
          
          header.appendChild(btn);
          clearInterval(addCustomButton);
      }
  }, 2000);
`;
