import React from 'react';

// A bright and cheerful color palette for the confetti
const COLORS = [
  '#26ccff', '#a25afd', '#ff5e7e', '#88ff5a', '#fcff42', '#ffa62d', '#ff36ff'
];

const ConfettiPiece: React.FC<{ style: React.CSSProperties }> = ({ style }) => {
    return <div style={style} />;
};

/**
 * A component to render a celebratory confetti effect.
 * It's self-contained and uses CSS animations for performance.
 */
const Confetti: React.FC<{ numberOfPieces?: number }> = ({ numberOfPieces = 200 }) => {
    const pieces = React.useMemo(() => {
        return Array.from({ length: numberOfPieces }).map((_, index) => {
            // Using CSS variables to introduce randomness into the CSS animation keyframes
            const xEnd = Math.random() * 300 - 150; // Horizontal drift from -150px to 150px
            const rotEnd = Math.random() * 720 + 360; // Final rotation between 360 and 1080 degrees

            const style: React.CSSProperties & { [key: string]: string | number } = {
                '--x-end': `${xEnd}px`,
                '--rot-end': `${rotEnd}deg`,
                position: 'absolute',
                width: `${Math.random() * 8 + 4}px`, // 4px to 12px width
                height: `${Math.random() * 6 + 4}px`, // 4px to 10px height
                backgroundColor: COLORS[Math.floor(Math.random() * COLORS.length)],
                top: `${-20 - Math.random() * 50}px`, // Start above the viewport
                left: `${Math.random() * 100}%`, // Start at a random horizontal position
                opacity: 1,
                transform: `rotate(${Math.random() * 360}deg)`, // Initial rotation
                // Staggered animation for a more natural effect
                animation: `fall ${Math.random() * 3 + 4}s ${Math.random() * 2}s linear forwards`,
            };
            return { id: index, style };
        });
    }, [numberOfPieces]);

    return (
        <>
            <style>
                {`
                    @keyframes fall {
                        to {
                            transform: translateY(110vh) translateX(var(--x-end)) rotate(var(--rot-end));
                            opacity: 0;
                        }
                    }
                `}
            </style>
            <div aria-hidden="true" className="fixed top-0 left-0 w-full h-full pointer-events-none z-10 overflow-hidden">
                {pieces.map(p => (
                    <ConfettiPiece key={p.id} style={p.style} />
                ))}
            </div>
        </>
    );
};

export default Confetti;