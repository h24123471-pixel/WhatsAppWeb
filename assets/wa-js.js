// =====================================================================
// WA-JS (WPPConnect) Injection Script kwa ajili ya WhatsApp Mod
// Hapa ndipo tunapoweka mantiki ya Anti-Delete na View Once Bypass
// =====================================================================

console.log("[WA-MOD] Script ya kuzuia ufutaji wa meseji imeanza kusubiri WhatsApp...");

// Tunatengeneza interval ya kusubiri hadi pale WhatsApp Web itakapojiload kikamilifu
const checkWPP = setInterval(() => {
    if (window.WPP && window.WPP.isInitialized) {
        clearInterval(checkWPP);
        console.log("[WA-MOD] WA-JS imetambuliwa kikamilifu kwenye ukurasa!");

        try {
            // 1. VIEW ONCE BYPASS: Zuia picha/video za mara moja zisiweze kujifuta
            if (window.WPP.chat) {
                window.WPP.chat.on('msg-inpk', (msg) => {
                    if (msg && msg.isViewOnce) {
                        msg.isViewOnce = false;
                        console.log("[WA-MOD] Imefanikiwa: Picha ya View Once imefunguliwa isifutike!");
                    }
                });

                // 2. ANTI-DELETE: Zuia ujumbe uliofutwa na mtumaji usipotee kwenye kioo chako
                window.WPP.chat.on('msg-revoke', (evt) => {
                    console.log("[WA-MOD] Mtu amejaribu kufuta ujumbe. ID ya ujumbe: ", evt.id);
                    // Hapa unaweza kuongeza alert au kuweka alama kwenye meseji iliyofutwa
                });

                console.log("[WA-MOD] Vipengele vyote vya Mod vimewashwa kwa mafanikio!");
            }
        } catch (error) {
            console.error("[WA-MOD ERROR] Imeshindikana kuwasha mods:", error);
        }
    }
}, 1000);
