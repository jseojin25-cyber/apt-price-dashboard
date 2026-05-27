import React from 'react';
import { motion } from 'framer-motion';
import { Landmark, TrendingUp, Award, Coins } from 'lucide-react';

// Utility to format price from "101,300" (만원) to "10억 1,300만원" or similar
export const formatKoreanPrice = (priceStr) => {
  if (!priceStr) return '-';
  const cleanPrice = parseInt(priceStr.replace(/,/g, ''), 10);
  if (isNaN(cleanPrice)) return priceStr;

  if (cleanPrice >= 10000) {
    const eok = Math.floor(cleanPrice / 10000);
    const man = cleanPrice % 10000;
    return `${eok}억${man > 0 ? ` ${man.toLocaleString()}만` : ''}원`;
  }
  return `${cleanPrice.toLocaleString()}만원`;
};

// Utility to format number of pyeong
export const getPyeong = (m2) => {
  return (parseFloat(m2) / 3.3058).toFixed(1);
};

export default function AptStats({ items }) {
  if (!items || items.length === 0) return null;

  // Process data
  const totalCount = items.length;

  const prices = items.map(item => parseInt(item.dealAmount.replace(/,/g, ''), 10));
  const avgPrice = Math.round(prices.reduce((sum, p) => sum + p, 0) / totalCount);

  // Highest transaction
  let maxItem = items[0];
  let maxVal = prices[0];
  for (let i = 1; i < items.length; i++) {
    if (prices[i] > maxVal) {
      maxVal = prices[i];
      maxItem = items[i];
    }
  }

  // Average price per pyeong
  const pyeongPrices = items.map(item => {
    const price = parseInt(item.dealAmount.replace(/,/g, ''), 10);
    const area = parseFloat(item.excluUseAr);
    const pyeong = area / 3.3058;
    return price / pyeong; // 만원 per pyeong
  });
  const avgPyeongPrice = Math.round(pyeongPrices.reduce((sum, p) => sum + p, 0) / totalCount);

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    show: { y: 0, opacity: 1, transition: { type: "spring", stiffness: 100 } }
  };

  return (
    <motion.div 
      className="stats-grid" 
      variants={containerVariants}
      initial="hidden"
      animate="show"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: '1.5rem',
        marginBottom: '2rem'
      }}
    >
      {/* Total Count Card */}
      <motion.div className="card glass stat-card" variants={itemVariants}>
        <div className="stat-header">
          <div className="stat-icon-wrapper" style={{ backgroundColor: 'rgba(139, 92, 246, 0.15)', color: 'var(--primary)' }}>
            <TrendingUp size={20} />
          </div>
          <span className="stat-title">총 거래 건수</span>
        </div>
        <div className="stat-value">{totalCount} <span className="stat-unit">건</span></div>
        <p className="stat-desc">해당 월의 신고된 거래량</p>
      </motion.div>

      {/* Average Price Card */}
      <motion.div className="card glass stat-card" variants={itemVariants}>
        <div className="stat-header">
          <div className="stat-icon-wrapper" style={{ backgroundColor: 'rgba(16, 185, 129, 0.15)', color: 'var(--success)' }}>
            <Coins size={20} />
          </div>
          <span className="stat-title">평균 거래가</span>
        </div>
        <div className="stat-value" style={{ fontSize: '1.4rem' }}>{formatKoreanPrice(avgPrice.toString())}</div>
        <p className="stat-desc">거래된 아파트들의 평균 금액</p>
      </motion.div>

      {/* Highest Price Card */}
      <motion.div className="card glass stat-card" variants={itemVariants}>
        <div className="stat-header">
          <div className="stat-icon-wrapper" style={{ backgroundColor: 'rgba(236, 72, 153, 0.15)', color: 'var(--accent)' }}>
            <Award size={20} />
          </div>
          <span className="stat-title">최고 실거래가</span>
        </div>
        <div className="stat-value" style={{ fontSize: '1.4rem', color: 'var(--accent)' }}>
          {formatKoreanPrice(maxItem.dealAmount)}
        </div>
        <p className="stat-desc" style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
          {maxItem.aptNm} ({maxItem.floor}층, {getPyeong(maxItem.excluUseAr)}평)
        </p>
      </motion.div>

      {/* Average Price per Pyeong Card */}
      <motion.div className="card glass stat-card" variants={itemVariants}>
        <div className="stat-header">
          <div className="stat-icon-wrapper" style={{ backgroundColor: 'rgba(245, 158, 11, 0.15)', color: 'var(--warning)' }}>
            <Landmark size={20} />
          </div>
          <span className="stat-title">평균 평당 단가</span>
        </div>
        <div className="stat-value">{Math.round(avgPyeongPrice).toLocaleString()} <span className="stat-unit">만원</span></div>
        <p className="stat-desc">3.3m² (1평) 기준 평균 거래가</p>
      </motion.div>
    </motion.div>
  );
}
