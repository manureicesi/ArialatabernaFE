import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

export type GridItem = { id: string | number; width: number; height: number };

interface JustifiedGridProps<T extends GridItem> {
  items: T[];
  renderItem: (item: T, size: { width: number; height: number }) => React.ReactNode;
  /** Altura obxectivo das filas en escritorio / móbil. */
  targetHeight?: number;
  mobileTargetHeight?: number;
  gap?: number;
  className?: string;
}

/**
 * Mosaico "tipo Google Fotos": filas de altura igual en que cada foto ocupa
 * ancho proporcional ao seu formato, ata encher o ancho do contenedor.
 */
function JustifiedGrid<T extends GridItem>({
  items,
  renderItem,
  targetHeight = 220,
  mobileTargetHeight = 130,
  gap = 6,
  className = '',
}: JustifiedGridProps<T>) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    if (ref.current) setWidth(ref.current.clientWidth);
  }, []);

  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const next = Math.floor(entries[0].contentRect.width);
      setWidth((prev) => (Math.abs(prev - next) > 1 ? next : prev));
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const rows = useMemo(() => {
    type Cell = { item: T; ratio: number };
    if (!width) return [] as Array<Array<{ item: T; w: number; h: number }>>;
    const target = width < 640 ? mobileTargetHeight : targetHeight;
    const result: Array<Array<{ item: T; w: number; h: number }>> = [];
    let row: Cell[] = [];
    let rowRatio = 0;

    const flush = (justify: boolean) => {
      if (!row.length) return;
      // Altura que fai que a fila ocupe exactamente o ancho dispoñible.
      const fitted = (width - gap * (row.length - 1)) / rowRatio;
      // A última fila non se estica de máis: queda á altura obxectivo.
      const h = justify ? fitted : Math.min(fitted, target);
      result.push(row.map((c) => ({ item: c.item, w: c.ratio * h, h })));
      row = [];
      rowRatio = 0;
    };

    for (const item of items) {
      // Limítase o formato para que unha panorámica ou unha tira non rompan a fila.
      const ratio = Math.max(0.4, Math.min(3, item.width / Math.max(1, item.height)));
      row.push({ item, ratio });
      rowRatio += ratio;
      if ((width - gap * (row.length - 1)) / rowRatio <= target) flush(true);
    }
    flush(false);
    return result;
  }, [items, width, targetHeight, mobileTargetHeight, gap]);

  return (
    <div ref={ref} className={className} style={{ display: 'flex', flexDirection: 'column', gap }}>
      {rows.map((row, i) => (
        <div key={i} style={{ display: 'flex', gap, height: row[0].h }}>
          {row.map(({ item, w, h }) => (
            <div key={item.id} style={{ width: w, height: h, flex: '0 0 auto' }}>
              {renderItem(item, { width: w, height: h })}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export default JustifiedGrid;
