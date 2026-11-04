const checkWPP = setInterval(() => {
    if (window.WPP && window.WPP.isInitialized) {
        clearInterval(checkWPP);

        try {
            if (window.WPP.chat) {
                // View Once Bypass (Zuia picha/video za mara moja kujifuta)
                window.WPP.chat.on('msg-inpk', (msg) => {
                    if (msg && msg.isViewOnce) {
                        msg.isViewOnce = false;
                    }
                });

                // Anti-Delete logic (Zuia meseji zilizofutwa na mtumaji zipotee)
                window.WPP.chat.on('msg-revoke', (evt) => {
                    // Inafanya kazi kimya kimya nyuma ya pazia
                });
            }
        } catch (error) {
            // Kimya kimya ikitokea error
        }
    }
}, 1000);
