import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatKoreanPrice, getPyeong } from './AptStats';

export default function PriceChart({ items }) {
  const [activeTab, setActiveTab] = useState('dong'); // 'dong' or 'scatter'
  const [hoveredNode, setHoveredNode] = useState(null);

  if (!items || items.length === 0) return null;

  // Prepare Dong-level statistics
  const dongData = {};
  items.forEach(item => {
    const dong = item.umdNm;
    const price = parseInt(item.dealAmount.replace(/,/g, ''), 10);
    if (!dongData[dong]) {
      dongData[dong] = { sum: 0, count: 0 };
    }
    dongData[dong].sum += price;
    dongData[dong].count += 1;
  });

  const dongs = Object.keys(dongData).map(dong => ({
    name: dong,
    avg: Math.round(dongData[dong].sum / dongData[dong].count),
    count: dongData[dong].count
  })).sort((a, b) => b.avg - a.avg).slice(0, 8); // Top 8 dongs

  // Prepare Scatter Plot data
  const scatterPoints = items.map((item, idx) => {
    const price = parseInt(item.dealAmount.replace(/,/g, ''), 10);
    const area = parseFloat(item.excluUseAr);
    return {
      id: idx,
      name: item.aptNm,
      price,
      area,
      floor: item.floor,
      dong: item.umdNm,
      day: item.dealDay,
      item
    };
  });

  // Limits for Scatter Plot
  const areas = scatterPoints.map(p => p.area);
  const prices = scatterPoints.map(p => p.price);
  
  const minArea = Math.min(...areas) * 0.9;
  const maxArea = Math.max(...areas) * 1.1;
  const minPrice = Math.min(...prices) * 0.9;
  const maxPrice = Math.max(...prices) * 1.1;

  // SVG dimensions
  const width = 500;
  const height = 240;
  const padding = { top: 20, right: 30, bottom: 40, left: 60 };

  // Calculate coordinates helper
  const getX = (area) => {
    return padding.left + ((area - minArea) / (maxArea - minArea)) * (width - padding.left - padding.right);
  };
  const getY = (price) => {
    return height - padding.bottom - ((price - minPrice) / (maxPrice - minPrice)) * (height - padding.top - padding.bottom);
  };

  return (
    <div className="card glass chart-card" style={{ padding: '1.5rem', position: 'relative' }}>
      {/* Tabs Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h3 className="card-title" style={{ margin: 0, fontSize: '1.1rem', fontWeight: '600' }}>실거래 분석 차트</h3>
        <div className="chart-tabs" style={{ display: 'flex', background: 'var(--surface)', padding: '4px', borderRadius: '8px', border: '1px solid var(--border)' }}>
          <button 
            className={`chart-tab ${activeTab === 'dong' ? 'active' : ''}`}
            onClick={() => setActiveTab('dong')}
            style={{
              padding: '6px 12px',
              border: 'none',
              background: activeTab === 'dong' ? 'var(--primary)' : 'transparent',
              color: activeTab === 'dong' ? 'white' : 'var(--text-muted)',
              fontSize: '0.8rem',
              fontWeight: '500',
              borderRadius: '6px',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
          >
            동별 평균가
          </button>
          <button 
            className={`chart-tab ${activeTab === 'scatter' ? 'active' : ''}`}
            onClick={() => setActiveTab('scatter')}
            style={{
              padding: '6px 12px',
              border: 'none',
              background: activeTab === 'scatter' ? 'var(--primary)' : 'transparent',
              color: activeTab === 'scatter' ? 'white' : 'var(--text-muted)',
              fontSize: '0.8rem',
              fontWeight: '500',
              borderRadius: '6px',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
          >
            면적대비 가격분포
          </button>
        </div>
      </div>

      {/* Chart Body */}
      <div style={{ position: 'relative', height: `${height}px`, width: '100%' }}>
        {activeTab === 'dong' ? (
          /* Bar Chart */
          <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%">
            <defs>
              <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.4} />
              </linearGradient>
            </defs>

            {/* Grid Lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
              const yVal = padding.top + ratio * (height - padding.top - padding.bottom);
              const maxVal = dongs.length > 0 ? dongs[0].avg : 0;
              const labelVal = Math.round(maxVal - ratio * maxVal);
              
              return (
                <g key={i} opacity={0.15}>
                  <line 
                    x1={padding.left} 
                    y1={yVal} 
                    x2={width - padding.right} 
                    y2={yVal} 
                    stroke="var(--text)" 
                    strokeWidth={1}
                    strokeDasharray="4,4"
                  />
                  <text 
                    x={padding.left - 8} 
                    y={yVal + 4} 
                    fill="var(--text)" 
                    fontSize={10} 
                    textAnchor="end"
                  >
                    {formatKoreanPrice(labelVal.toString()).replace('원', '')}
                  </text>
                </g>
              );
            })}

            {/* Bars */}
            {dongs.map((d, idx) => {
              const maxAvg = dongs[0].avg;
              const barHeight = ((d.avg) / maxAvg) * (height - padding.top - padding.bottom);
              const barWidth = 30;
              const gap = (width - padding.left - padding.right) / dongs.length;
              const x = padding.left + idx * gap + (gap - barWidth) / 2;
              const y = height - padding.bottom - barHeight;

              return (
                <g key={d.name}>
                  {/* Bar Element */}
                  <motion.rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={6}
                    fill="url(#barGrad)"
                    initial={{ scaleY: 0, originY: 1 }}
                    animate={{ scaleY: 1 }}
                    transition={{ duration: 0.5, delay: idx * 0.05 }}
                    style={{ cursor: 'pointer' }}
                    whileHover={{ filter: 'brightness(1.2)' }}
                    onMouseEnter={(e) => setHoveredNode({
                      x: x + barWidth / 2,
                      y: y - 10,
                      content: (
                        <div>
                          <strong>{d.name}</strong>
                          <div>평균: <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{formatKoreanPrice(d.avg.toString())}</span></div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>거래량: {d.count}건</div>
                        </div>
                      )
                    })}
                    onMouseLeave={() => setHoveredNode(null)}
                  />
                  
                  {/* Label */}
                  <text
                    x={x + barWidth / 2}
                    y={height - padding.bottom + 16}
                    fill="var(--text-muted)"
                    fontSize={10}
                    textAnchor="middle"
                  >
                    {d.name}
                  </text>
                </g>
              );
            })}
          </svg>
        ) : (
          /* Scatter Plot */
          <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%">
            {/* Grid & Axis Lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
              const yVal = padding.top + ratio * (height - padding.top - padding.bottom);
              const priceVal = Math.round(maxPrice - ratio * (maxPrice - minPrice));
              
              return (
                <line 
                  key={`y-${i}`} 
                  x1={padding.left} 
                  y1={yVal} 
                  x2={width - padding.right} 
                  y2={yVal} 
                  stroke="var(--border)" 
                  strokeWidth={1}
                  opacity={0.3}
                />
              );
            })}

            {/* Y-axis Labels */}
            {[0, 0.5, 1].map((ratio, i) => {
              const yVal = padding.top + ratio * (height - padding.top - padding.bottom);
              const priceVal = Math.round(maxPrice - ratio * (maxPrice - minPrice));
              return (
                <text 
                  key={`y-label-${i}`}
                  x={padding.left - 8} 
                  y={yVal + 4} 
                  fill="var(--text-muted)" 
                  fontSize={10} 
                  textAnchor="end"
                >
                  {formatKoreanPrice(priceVal.toString()).replace('원', '')}
                </text>
              );
            })}

            {/* X-axis Labels */}
            {[0, 0.5, 1].map((ratio, i) => {
              const xVal = padding.left + ratio * (width - padding.left - padding.right);
              const areaVal = Math.round(minArea + ratio * (maxArea - minArea));
              return (
                <text 
                  key={`x-label-${i}`}
                  x={xVal} 
                  y={height - padding.bottom + 16} 
                  fill="var(--text-muted)" 
                  fontSize={10} 
                  textAnchor="middle"
                >
                  {areaVal}㎡ ({getPyeong(areaVal)}평)
                </text>
              );
            })}

            {/* Scatter dots */}
            {scatterPoints.map((p) => {
              const cx = getX(p.area);
              const cy = getY(p.price);

              return (
                <motion.circle
                  key={p.id}
                  cx={cx}
                  cy={cy}
                  r={6}
                  fill="var(--primary)"
                  stroke="white"
                  strokeWidth={1.5}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 0.8, scale: 1 }}
                  whileHover={{ scale: 1.6, fill: 'var(--accent)', opacity: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 10 }}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredNode({
                    x: cx,
                    y: cy - 12,
                    content: (
                      <div>
                        <strong>{p.name}</strong>
                        <div>금액: <span style={{ color: 'var(--accent)', fontWeight: 600 }}>{formatKoreanPrice(p.price.toString())}</span></div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {p.dong} | {p.floor}층 | {p.area.toFixed(1)}㎡ ({getPyeong(p.area)}평)
                        </div>
                      </div>
                    )
                  })}
                  onMouseLeave={() => setHoveredNode(null)}
                />
              );
            })}
          </svg>
        )}

        {/* Dynamic Tooltip */}
        <AnimatePresence>
          {hoveredNode && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 5 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 5 }}
              style={{
                position: 'absolute',
                left: `${(hoveredNode.x / width) * 100}%`,
                top: `${(hoveredNode.y / height) * 100}%`,
                transform: 'translate(-50%, -100%)',
                backgroundColor: 'rgba(15, 15, 15, 0.95)',
                border: '1px solid var(--glass-border)',
                borderRadius: '8px',
                padding: '8px 12px',
                color: 'white',
                fontSize: '0.8rem',
                zIndex: 10,
                pointerEvents: 'none',
                minWidth: '160px',
                boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)',
                backdropFilter: 'blur(8px)'
              }}
            >
              {hoveredNode.content}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
