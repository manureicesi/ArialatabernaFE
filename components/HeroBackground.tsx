import React, { useEffect, useState } from 'react';

interface HeroBackgroundProps {
  /** Portadas configuradas en el CMR (una o varias). */
  images: string[];
  /** Imagen de reserva cuando no hay portadas. */
  fallbackUrl: string;
  alt: string;
  intervalMs?: number;
}

/** Fondo de portada: una foto, o varias en pase automático con fundido suave. */
const HeroBackground: React.FC<HeroBackgroundProps> = ({ images, fallbackUrl, alt, intervalMs = 6500 }) => {
  const list = images.length > 0 ? images : [fallbackUrl];
  const [index, setIndex] = useState(0);
  const listKey = list.join('|');

  useEffect(() => {
    setIndex(0);
    if (list.length < 2) return;
    // Quien prefiere menos movimiento ve solo la primera foto.
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % list.length), intervalMs);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listKey, intervalMs]);

  if (list.length === 1) {
    return <img src={list[0]} alt={alt} className="w-full h-full object-cover opacity-40 scale-105 animate-pulse-slow" />;
  }

  return (
    <>
      {list.map((src, i) => (
        <img
          key={src}
          src={src}
          alt={i === index ? alt : ''}
          aria-hidden={i !== index}
          className={`absolute inset-0 w-full h-full object-cover scale-105 animate-pulse-slow transition-opacity duration-[1800ms] ${i === index ? 'opacity-40' : 'opacity-0'}`}
        />
      ))}
    </>
  );
};

export default HeroBackground;
