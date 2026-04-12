"use client";

import React, { useState, useEffect, useRef } from "react";
import * as THREE from "three";
// @ts-ignore
import CLOUDS from "vanta/dist/vanta.clouds.min";

const VantaBackground = () => {
    const [vantaEffect, setVantaEffect] = useState<any>(null);
    const vantaRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!vantaEffect) {
            setVantaEffect(
                CLOUDS({
                    el: vantaRef.current,
                    THREE: THREE,
                    mouseControls: true,
                    touchControls: true,
                    gyroControls: false,
                    minHeight: 200.00,
                    minWidth: 200.00,
                    skyColor: 0x0a1428, // Deep night blue
                    cloudColor: 0x1e293b, // Slated clouds
                    cloudShadowColor: 0x020617, // Very dark shadow
                    sunColor: 0x3b82f6, // Blue sun highlight
                    sunGlareColor: 0x1e3a8a, // Glare
                    sunlightColor: 0x1d4ed8, // Sunlight tint
                    speed: 1.00
                })
            );
        }
        return () => {
            if (vantaEffect) vantaEffect.destroy();
        };
    }, [vantaEffect]);

    return (
        <div
            ref={vantaRef}
            className="fixed inset-0 -z-10 pointer-events-none overflow-hidden"
            style={{ isolation: 'isolate' }}
        />
    );
};

export default VantaBackground;
