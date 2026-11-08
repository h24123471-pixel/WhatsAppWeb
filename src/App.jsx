import React, { useState } from 'react';

export default function App() {
    const [isPremium, setIsPremium] = useState(false);

    return (
        <div style={{ 
            backgroundColor: '#111b21', 
            color: '#e9edef', 
            height: '100vh', 
            display: 'flex', 
            flexDirection: 'column',
            fontFamily: 'sans-serif',
            margin: 0,
            overflow: 'hidden'
        }}>
            
            {/* Sehemu ya Juu (Navbar ya ndani kwa ndani) */}
            <header style={{ 
                padding: '15px', 
                backgroundColor: '#202c33', 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center',
                borderBottom: '1px solid #222d34'
            }}>
                <h2 style={{ margin: 0, fontSize: '18px', color: '#00a884' }}>WhatsApp Web Pro</h2>
                <span style={{ 
                    fontSize: '12px', 
                    background: isPremium ? '#00a884' : '#3fc0ff', 
                    padding: '4px 8px', 
                    borderRadius: '4px', 
                    fontWeight: 'bold',
                    color: '#000' 
                }}>
                    {isPremium ? 'PREMIUM' : 'FREE VERSION'}
                </span>
            </header>

            {/* Sehemu ya WhatsApp Web */}
            <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <iframe 
                    src="https://web.whatsapp.com" 
                    title="WhatsApp Web"
                    style={{ 
                        flex: 1, 
                        width: '100%', 
                        border: 'none',
                        backgroundColor: '#222d34'
                    }}
                    allow="camera; microphone; clipboard-read; clipboard-write"
                />
            </main>

        </div>
    );
}
