import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Building2, Search, ArrowUpDown, ChevronLeft, ChevronRight, X, 
  MapPin, Calendar, HelpCircle, FileSpreadsheet, Info, Check, Loader2 
} from 'lucide-react';
import { REGION_DATA } from './utils/RegionData';
import AptStats, { formatKoreanPrice, getPyeong } from './components/AptStats';
import PriceChart from './components/PriceChart';
import AptMap from './components/AptMap';
import './App.css';

// Global defined from vite.config.js
const API_KEY = typeof __APT_API_KEY__ !== 'undefined' ? __APT_API_KEY__ : '';

function App() {
  // Search parameters
  const [selectedSidoIdx, setSelectedSidoIdx] = useState(0);
  const [selectedSigunguCode, setSelectedSigunguCode] = useState(REGION_DATA[0].sigungu[0].code);
  const [dealYear, setDealYear] = useState('2024');
  const [dealMonth, setDealMonth] = useState('01');
  
  // Dynamic Kakao key setup
  const [kakaoJsKey, setKakaoJsKey] = useState(() => {
    return localStorage.getItem('sunc-kakao-js-key') || '';
  });
  const [showSettings, setShowSettings] = useState(false);

  const handleSaveKakaoKey = (newKey) => {
    localStorage.setItem('sunc-kakao-js-key', newKey);
    setKakaoJsKey(newKey);
  };
  
  // App state
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Table state
  const [currentPage, setCurrentPage] = useState(1);
  const [sortConfig, setSortConfig] = useState({ key: 'dealAmount', direction: 'desc' });
  const [selectedItem, setSelectedItem] = useState(null);

  const itemsPerPage = 8;

  // Initialize: Load initial data automatically
  useEffect(() => {
    handleSearch();
  }, []);

  const handleSidoChange = (e) => {
    const idx = parseInt(e.target.value, 10);
    setSelectedSidoIdx(idx);
    // Automatically select the first sigungu of the new Sido
    setSelectedSigunguCode(REGION_DATA[idx].sigungu[0].code);
  };

  const handleSearch = async () => {
    setIsLoading(true);
    setError(null);
    setItems([]);
    setCurrentPage(1);

    if (!API_KEY) {
      setError(".env 파일에 API 키가 설정되지 않았습니다. [apt] key=\"...\" 형태로 설정한 뒤 Vite 서버를 재시작해주세요.");
      setIsLoading(false);
      return;
    }

    try {
      const ym = `${dealYear}${dealMonth}`;
      // Query through our local CORS-bypassing Vite proxy `/api-go` (also mapped in vercel.json)
      const url = `/api-go/1613000/RTMSDataSvcAptTrade/getRTMSDataSvcAptTrade?serviceKey=${encodeURIComponent(API_KEY)}&LAWD_CD=${selectedSigunguCode}&DEAL_YMD=${ym}&_type=json&numOfRows=200`;
      
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP Error: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.response?.header?.resultCode !== '000') {
        throw new Error(data.response?.header?.resultMsg || 'API Error occurred.');
      }

      const resData = data.response?.body?.items?.item;
      let loadedItems = [];
      if (resData) {
        if (Array.isArray(resData)) {
          loadedItems = resData;
        } else {
          loadedItems = [resData];
        }
      }

      setItems(loadedItems);
    } catch (err) {
      console.error("API error:", err);
      setError("데이터를 불러오는 중 오류가 발생했습니다. API 호출 속도 제한 또는 시군구 코드를 확인해보세요.");
    } finally {
      setIsLoading(false);
    }
  };

  // Sorting Handler
  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  // Process data for presentation (Search Query + Sort)
  const getProcessedItems = () => {
    // 1. Filter by search query
    let filtered = items.filter(item => {
      if (!searchQuery) return true;
      const term = searchQuery.toLowerCase();
      return (
        item.aptNm?.toLowerCase().includes(term) ||
        item.umdNm?.toLowerCase().includes(term)
      );
    });

    // 2. Sort
    filtered.sort((a, b) => {
      let aValue = a[sortConfig.key];
      let bValue = b[sortConfig.key];

      // Parse numerical values
      if (sortConfig.key === 'dealAmount') {
        aValue = parseInt(a.dealAmount.replace(/,/g, ''), 10);
        bValue = parseInt(b.dealAmount.replace(/,/g, ''), 10);
      } else if (sortConfig.key === 'excluUseAr' || sortConfig.key === 'floor' || sortConfig.key === 'buildYear') {
        aValue = parseFloat(aValue);
        bValue = parseFloat(bValue);
      } else if (sortConfig.key === 'dealDay') {
        aValue = parseInt(a.dealDay, 10);
        bValue = parseInt(b.dealDay, 10);
      }

      if (aValue < bValue) {
        return sortConfig.direction === 'asc' ? -1 : 1;
      }
      if (aValue > bValue) {
        return sortConfig.direction === 'asc' ? 1 : -1;
      }
      return 0;
    });

    return filtered;
  };

  const processedItems = getProcessedItems();

  // Pagination logic
  const totalPages = Math.max(1, Math.ceil(processedItems.length / itemsPerPage));
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = processedItems.slice(indexOfFirstItem, indexOfLastItem);

  const getSigunguName = () => {
    const currentSido = REGION_DATA[selectedSidoIdx];
    const sgg = currentSido.sigungu.find(s => s.code === selectedSigunguCode);
    return `${currentSido.sidoName} ${sgg ? sgg.name : ''}`;
  };

  return (
    <div className="app-container">
      {/* Header */}
      <header style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div className="stat-icon-wrapper" style={{ background: 'var(--primary)', color: 'white', width: '40px', height: '40px', borderRadius: '12px' }}>
            <Building2 size={22} />
          </div>
          <div className="logo" style={{ fontSize: '1.75rem', fontWeight: 800 }}>아파트 실거래가 MVP</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--surface)', padding: '6px 12px', borderRadius: '20px', border: '1px solid var(--border)', fontSize: '0.82rem' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: API_KEY ? 'var(--success)' : 'var(--warning)' }}></span>
            <span style={{ color: 'var(--text-muted)' }}>
              MOLIT API: {API_KEY ? '정상' : '설정필요'}
            </span>
          </div>
          <button 
            onClick={() => setShowSettings(!showSettings)}
            style={{ 
              background: showSettings ? 'var(--primary)' : 'var(--surface)', 
              color: 'white', 
              border: '1px solid var(--border)', 
              borderRadius: '20px', 
              padding: '6px 12px', 
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              transition: 'all 0.2s ease',
              fontWeight: 600
            }}
          >
            <span>지도 키 설정</span>
          </button>
        </div>
      </header>

      {/* Settings Panel */}
      <AnimatePresence>
        {showSettings && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="card glass" 
            style={{ padding: '1.5rem', marginBottom: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem', overflow: 'hidden' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <h4 style={{ fontWeight: 600, fontSize: '0.95rem', margin: 0 }}>카카오 지도 JavaScript 인증키 설정</h4>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                지도를 활성화하기 위해 카카오 개발자 센터(developers.kakao.com)에서 발급받은 <strong>JavaScript 키</strong>를 입력해주세요. 입력 시 실거래 위치 매핑 속도와 100% 매칭률을 보이는 카카오 공식 지도가 자동으로 활성화됩니다.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
              <input 
                type="text" 
                className="search-input" 
                placeholder="카카오 JavaScript 키를 붙여넣으세요 (예: 4a6b...)"
                defaultValue={kakaoJsKey}
                onChange={(e) => handleSaveKakaoKey(e.target.value.trim())}
                style={{ fontSize: '0.85rem', flex: 1 }}
              />
              <span style={{ fontSize: '0.82rem', color: kakaoJsKey ? 'var(--success)' : 'var(--warning)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                {kakaoJsKey ? '✓ 카카오맵 작동중' : '⚠ 미입력 (오픈맵 백업 구동)'}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filter and Search Panel */}
      <div className="card glass search-section">
        <div className="search-grid">
          {/* Sido Select */}
          <div className="dropdown-container">
            <span className="dropdown-label">시/도</span>
            <select className="dropdown-select" value={selectedSidoIdx} onChange={handleSidoChange}>
              {REGION_DATA.map((sido, idx) => (
                <option key={sido.sidoName} value={idx}>{sido.sidoName}</option>
              ))}
            </select>
          </div>

          {/* Sigungu Select */}
          <div className="dropdown-container">
            <span className="dropdown-label">구/군</span>
            <select className="dropdown-select" value={selectedSigunguCode} onChange={(e) => setSelectedSigunguCode(e.target.value)}>
              {REGION_DATA[selectedSidoIdx].sigungu.map((sgg) => (
                <option key={sgg.code} value={sgg.code}>{sgg.name}</option>
              ))}
            </select>
          </div>

          {/* Deal Year */}
          <div className="dropdown-container">
            <span className="dropdown-label">년도</span>
            <select className="dropdown-select" value={dealYear} onChange={(e) => setDealYear(e.target.value)}>
              {['2026', '2025', '2024', '2023', '2022', '2021', '2020'].map(yr => (
                <option key={yr} value={yr}>{yr}년</option>
              ))}
            </select>
          </div>

          {/* Deal Month */}
          <div className="dropdown-container">
            <span className="dropdown-label">월</span>
            <select className="dropdown-select" value={dealMonth} onChange={(e) => setDealMonth(e.target.value)}>
              {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map(mon => (
                <option key={mon} value={mon}>{parseInt(mon, 10)}월</option>
              ))}
            </select>
          </div>

          {/* Search Button */}
          <button className="search-button" onClick={handleSearch} disabled={isLoading}>
            {isLoading ? <Loader2 size={18} className="spin" /> : <Search size={18} />}
            <span>실거래가 조회</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <AnimatePresence mode="wait">
        {isLoading ? (
          <motion.div 
            key="loader"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="loader-container card glass"
          >
            <Loader2 size={40} className="spin-large" />
            <div style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>국토교통부 실거래 데이터 조회 중...</div>
          </motion.div>
        ) : error ? (
          <motion.div 
            key="error"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="card glass" 
            style={{ padding: '3rem 2rem', textAlign: 'center', borderLeft: '4px solid var(--accent)' }}
          >
            <Info size={36} color="var(--accent)" style={{ marginBottom: '1rem' }} />
            <h3 style={{ marginBottom: '0.5rem', fontWeight: 600 }}>조회 오류 발생</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', maxWidth: '500px', margin: '0 auto' }}>
              {error}
            </p>
          </motion.div>
        ) : items.length === 0 ? (
          <motion.div 
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="card glass empty-container"
          >
            <HelpCircle size={36} style={{ marginBottom: '1rem', color: 'var(--text-muted)' }} />
            <h3 style={{ marginBottom: '0.5rem', fontWeight: 600, color: 'white' }}>조회된 실거래 데이터가 없습니다</h3>
            <p style={{ fontSize: '0.9rem', maxWidth: '400px' }}>
              선택한 지역({getSigunguName()})과 년월({dealYear}년 {parseInt(dealMonth, 10)}월)에 신고된 아파트 매매 실거래 내역이 아직 없거나 계약이 없는 상태입니다.
            </p>
          </motion.div>
        ) : (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {/* Stats Dashboard */}
            <AptStats items={items} />

            {/* Giant Full-Width Map */}
            <AptMap 
              items={items}
              selectedItem={selectedItem}
              sidoName={REGION_DATA[selectedSidoIdx].sidoName}
              sigunguName={REGION_DATA[selectedSidoIdx].sigungu.find(s => s.code === selectedSigunguCode)?.name}
              onItemClick={(item) => setSelectedItem(item)}
              kakaoJsKey={kakaoJsKey}
            />

            <div style={{ marginTop: '2rem' }} />

            {/* Grid for Table & Chart */}
            <div className="main-dashboard">
              {/* Left Column: Interactive Table */}
              <div className="card glass table-card">
                <div className="table-header-container">
                  <div>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <FileSpreadsheet size={18} color="var(--primary)" /> 
                      실거래 내역 리스트
                    </h3>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      총 {processedItems.length}건 정렬됨 (전체 {items.length}건)
                    </p>
                  </div>

                  {/* Keyword search filter */}
                  <div style={{ position: 'relative', width: '200px' }}>
                    <input 
                      type="text" 
                      className="search-input" 
                      placeholder="아파트명/동 검색..."
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setCurrentPage(1);
                      }}
                      style={{ padding: '0.5rem 2.25rem 0.5rem 0.75rem', fontSize: '0.8rem', borderRadius: '8px' }}
                    />
                    <Search size={14} style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  </div>
                </div>

                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th onClick={() => handleSort('aptNm')}>아파트명 <ArrowUpDown size={12} style={{ marginLeft: '4px' }} /></th>
                        <th onClick={() => handleSort('umdNm')}>법정동 <ArrowUpDown size={12} style={{ marginLeft: '4px' }} /></th>
                        <th onClick={() => handleSort('dealAmount')} style={{ textAlign: 'right' }}>거래금액 <ArrowUpDown size={12} style={{ marginLeft: '4px' }} /></th>
                        <th onClick={() => handleSort('excluUseAr')} style={{ textAlign: 'right' }}>전용면적 <ArrowUpDown size={12} style={{ marginLeft: '4px' }} /></th>
                        <th onClick={() => handleSort('floor')} style={{ textAlign: 'right' }}>층수 <ArrowUpDown size={12} style={{ marginLeft: '4px' }} /></th>
                        <th onClick={() => handleSort('dealDay')} style={{ textAlign: 'right' }}>거래일 <ArrowUpDown size={12} style={{ marginLeft: '4px' }} /></th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentItems.map((item, idx) => (
                        <tr key={idx} onClick={() => setSelectedItem(item)}>
                          <td style={{ fontWeight: 600 }}>{item.aptNm}</td>
                          <td>
                            <span className="badge badge-dong">{item.umdNm}</span>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--accent)' }}>
                            {formatKoreanPrice(item.dealAmount).replace('원', '')}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            {parseFloat(item.excluUseAr).toFixed(1)}㎡ ({getPyeong(item.excluUseAr)}평)
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <span className="badge badge-floor">{item.floor}층</span>
                          </td>
                          <td style={{ textAlign: 'right', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {item.dealMonth}/{item.dealDay}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination footer */}
                {totalPages > 1 && (
                  <div className="pagination">
                    <button 
                      className="pagination-btn"
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    {[...Array(totalPages)].map((_, i) => {
                      const pageNum = i + 1;
                      // Display dynamic range if pages are too many
                      if (totalPages > 6 && Math.abs(currentPage - pageNum) > 2 && pageNum !== 1 && pageNum !== totalPages) {
                        if (pageNum === 2 || pageNum === totalPages - 1) {
                          return <span key={pageNum} style={{ color: 'var(--text-muted)', padding: '0 4px' }}>...</span>;
                        }
                        return null;
                      }

                      return (
                        <button 
                          key={pageNum}
                          className={`pagination-btn ${currentPage === pageNum ? 'active' : ''}`}
                          onClick={() => setCurrentPage(pageNum)}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                    <button 
                      className="pagination-btn"
                      onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </div>

              {/* Right Column: Visual Charts */}
              <div>
                <PriceChart items={items} />
                
                {/* Additional Insight Banner */}
                <div className="card glass" style={{ marginTop: '2rem', padding: '1.5rem', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
                  <div className="stat-icon-wrapper" style={{ backgroundColor: 'rgba(139, 92, 246, 0.12)', color: 'var(--primary)', flexShrink: 0 }}>
                    <Info size={18} />
                  </div>
                  <div>
                    <h4 style={{ fontWeight: 600, marginBottom: '4px', fontSize: '0.9rem' }}>실거래가 활용 팁</h4>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>
                      거래 상세 내역 리스트의 행을 클릭하시면 해당 실거래 계약의 상세 정보(평당 단가, 건축 년도 및 아파트 연차 등)를 한 눈에 보기 쉽게 확인하실 수 있습니다.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Details Sliding Modal Sheet */}
      <AnimatePresence>
        {selectedItem && (
          <motion.div 
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedItem(null)}
          >
            <motion.div 
              className="modal-content"
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button className="modal-close" onClick={() => setSelectedItem(null)}>
                <X size={20} />
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
                <MapPin size={22} className="accent" color="var(--primary)" />
                <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>실거래 계약 상세 정보</h3>
              </div>

              <div style={{ background: 'var(--surface-hover)', padding: '1rem', borderRadius: '12px', border: '1px solid var(--border)', marginBottom: '1.5rem' }}>
                <h4 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'white', marginBottom: '4px' }}>{selectedItem.aptNm}</h4>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {getSigunguName()} {selectedItem.umdNm} {selectedItem.jibun}번지
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {/* Deal Amount */}
                <div className="detail-row">
                  <span className="detail-label">거래 금액 (실거래가)</span>
                  <span className="detail-value" style={{ color: 'var(--accent)', fontSize: '1.1rem', fontWeight: 800 }}>
                    {formatKoreanPrice(selectedItem.dealAmount)}
                  </span>
                </div>

                {/* Exclu Use Area */}
                <div className="detail-row">
                  <span className="detail-label">전용 면적</span>
                  <span className="detail-value">
                    {selectedItem.excluUseAr}㎡ ({getPyeong(selectedItem.excluUseAr)}평형)
                  </span>
                </div>

                {/* Pyeong Price */}
                <div className="detail-row">
                  <span className="detail-label">평당 계약 단가</span>
                  <span className="detail-value">
                    {Math.round(parseInt(selectedItem.dealAmount.replace(/,/g, ''), 10) / (parseFloat(selectedItem.excluUseAr) / 3.3058)).toLocaleString()} 만원 / 평
                  </span>
                </div>

                {/* Floor */}
                <div className="detail-row">
                  <span className="detail-label">해당 층수</span>
                  <span className="detail-value">{selectedItem.floor}층</span>
                </div>

                {/* Build Year */}
                <div className="detail-row">
                  <span className="detail-label">건축 년도 (준공 년도)</span>
                  <span className="detail-value">
                    {selectedItem.buildYear}년 ({new Date().getFullYear() - parseInt(selectedItem.buildYear, 10)}년차)
                  </span>
                </div>

                {/* Deal Date */}
                <div className="detail-row">
                  <span className="detail-label">계약 일자</span>
                  <span className="detail-value" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Calendar size={14} color="var(--text-muted)" />
                    {selectedItem.dealYear}년 {selectedItem.dealMonth}월 {selectedItem.dealDay}일
                  </span>
                </div>

                {/* Deal Type */}
                <div className="detail-row">
                  <span className="detail-label">거래 유형</span>
                  <span className="detail-value">
                    {selectedItem.dealingGbn || '직거래'} 
                    {selectedItem.estateAgentSggNm && ` (${selectedItem.estateAgentSggNm})`}
                  </span>
                </div>
              </div>

              <button 
                className="button-primary" 
                onClick={() => setSelectedItem(null)} 
                style={{ marginTop: '1.5rem' }}
              >
                <span>확인 완료</span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
