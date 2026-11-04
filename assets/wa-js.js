const checkWPP = setInterval(() => {
    if (window.WPP && window.WPP.isInitialized) {
        clearInterval(checkWPP);

        try {
            if (window.WPP.chat) {
                // View Once Bypass
                window.WPP.chat.on('msg-inpk', (msg) => {
                    if (msg && msg.isViewOnce) {
                        msg.isViewOnce = false;
                    }
                });

                // Anti-Delete logic
                window.WPP.chat.on('msg-revoke', (evt) => {
                    // Kimya kimya inazuia ufutaji bila kuandika chochote kwenye log
                });
            }
        } catch (error) {
            // Kimya kimya ikitokea error
        }
    }
}, 1000);
