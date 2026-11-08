import React, { useState } from 'react';
import Navbar from './components/Navbar';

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
            
            {/* Tunavuta Navbar yetu ya juu */}
            <Navbar isPremium={isPremium} />

            {/* Sehemu ya Kuonyesha WhatsApp Web */}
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
