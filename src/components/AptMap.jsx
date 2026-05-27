import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Navigation, Info, Loader2, Sparkles, Map } from 'lucide-react';
import { formatKoreanPrice } from './AptStats';

// Global Kakao JS Key injected from vite.config.js
const KAKAO_JS_KEY = typeof __KAKAO_JS_KEY__ !== 'undefined' ? __KAKAO_JS_KEY__ : '';

// In-memory geocoding cache to prevent repeated API calls
const geocodeCache = {};

export default function AptMap({ items, selectedItem, sidoName, sigunguName, onItemClick, kakaoJsKey }) {
  const mapRef = useRef(null);
  
  // Choose key from passed prop OR fallback to .env compiled key
  const activeKakaoKey = kakaoJsKey || KAKAO_JS_KEY;
  const [useKakao, setUseKakao] = useState(!!activeKakaoKey);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geocodedCount, setGeocodedCount] = useState(0);

  // References for map objects
  const mapInstance = useRef(null);
  const markerGroupRef = useRef(null); // Used for Leaflet
  const kakaoMarkers = useRef([]); // Used for Kakao Map
  const kakaoCustomOverlays = useRef([]); // Used for Kakao Map Overlays

  // Update useKakao state reactively when the key changes
  useEffect(() => {
    const nextUseKakao = !!activeKakaoKey;
    if (useKakao !== nextUseKakao) {
      setUseKakao(nextUseKakao);
      setIsMapLoaded(false);
      if (mapInstance.current) {
        // Clear old map instance
        mapRef.current.innerHTML = '';
        mapInstance.current = null;
      }
    }
  }, [activeKakaoKey]);

  // 1. Dynamic Script Loader for Kakao Maps
  useEffect(() => {
    if (useKakao && activeKakaoKey) {
      const scriptId = 'kakao-maps-sdk';
      let existingScript = document.getElementById(scriptId);

      const initKakaoMap = () => {
        if (window.kakao && window.kakao.maps) {
          window.kakao.maps.load(() => {
            setIsMapLoaded(true);
          });
        }
      };

      if (!existingScript) {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${activeKakaoKey}&autoload=false&libraries=services`;
        script.async = true;
        script.onload = initKakaoMap;
        script.onerror = () => {
          console.error("Kakao Maps SDK load failed. Falling back to OpenStreetMap.");
          setUseKakao(false);
        };
        document.head.appendChild(script);
      } else {
        // If script already exists but keys matched or loaded
        initKakaoMap();
      }
    } else {
      // Leaflet requires window.L
      if (window.L) {
        setIsMapLoaded(true);
      }
    }
  }, [useKakao]);

  // 2. Initialize Map Instance (Leaflet or Kakao)
  useEffect(() => {
    if (!isMapLoaded || !mapRef.current) return;

    if (useKakao && window.kakao && window.kakao.maps) {
      // Initialize Kakao Map
      if (!mapInstance.current) {
        const options = {
          center: new window.kakao.maps.LatLng(37.5665, 126.9780),
          level: 5
        };
        mapInstance.current = new window.kakao.maps.Map(mapRef.current, options);

        // Add Zoom Controls
        const zoomControl = new window.kakao.maps.ZoomControl();
        mapInstance.current.addControl(zoomControl, window.kakao.maps.ControlPosition.RIGHT);
      }
    } else if (!useKakao && window.L) {
      // Initialize Leaflet Map
      if (!mapInstance.current) {
        mapInstance.current = window.L.map(mapRef.current, {
          zoomControl: false,
          attributionControl: false
        }).setView([37.5665, 126.9780], 13);

        window.L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
          maxZoom: 19
        }).addTo(mapInstance.current);

        window.L.control.zoom({ position: 'bottomright' }).addTo(mapInstance.current);

        markerGroupRef.current = window.L.layerGroup().addTo(mapInstance.current);
      }
    }

    // Cleanup: Reset map on unmount
    return () => {
      // We keep the instance alive but clear elements if needed
    };
  }, [isMapLoaded, useKakao]);

  // 3. Center Map on Region (Sigungu) change
  useEffect(() => {
    if (!mapInstance.current || !sigunguName || !isMapLoaded) return;

    const centerRegion = async () => {
      const regionQuery = `${sidoName} ${sigunguName}`;

      if (useKakao) {
        // Use Kakao Maps native Address Search (Geocoder)
        const geocoder = new window.kakao.maps.services.Geocoder();
        geocoder.addressSearch(regionQuery, (result, status) => {
          if (status === window.kakao.maps.services.Status.OK && mapInstance.current) {
            const coords = new window.kakao.maps.LatLng(result[0].y, result[0].x);
            mapInstance.current.setCenter(coords);
            mapInstance.current.setLevel(6);
          }
        });
      } else {
        // Fallback to Leaflet Geocoding (Nominatim)
        if (geocodeCache[regionQuery]) {
          const { lat, lon } = geocodeCache[regionQuery];
          mapInstance.current.setView([lat, lon], 13);
          return;
        }
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(regionQuery)}&format=json&limit=1`);
          const data = await res.json();
          if (data && data.length > 0) {
            const lat = parseFloat(data[0].lat);
            const lon = parseFloat(data[0].lon);
            geocodeCache[regionQuery] = { lat, lon };
            mapInstance.current.setView([lat, lon], 13);
          }
        } catch (e) {
          console.error("Leaflet region center failed:", e);
        }
      }
    };

    centerRegion();
  }, [sidoName, sigunguName, isMapLoaded, useKakao]);

  // 4. Place Markers for loaded items
  useEffect(() => {
    if (!mapInstance.current || !isMapLoaded || !items || items.length === 0) return;

    // Filter top 8 unique apartments
    const uniqueApts = [];
    const seen = new Set();
    for (const item of items) {
      const key = `${item.umdNm} ${item.aptNm}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueApts.push(item);
      }
      if (uniqueApts.length >= 8) break;
    }

    setIsGeocoding(true);
    setGeocodedCount(0);

    if (useKakao) {
      // Clear Kakao Markers & Overlays
      kakaoMarkers.current.forEach(m => m.setMap(null));
      kakaoCustomOverlays.current.forEach(o => o.setMap(null));
      kakaoMarkers.current = [];
      kakaoCustomOverlays.current = [];

      const geocoder = new window.kakao.maps.services.Geocoder();
      let completed = 0;

      uniqueApts.forEach((item) => {
        const fullAddr = `${sidoName} ${sigunguName} ${item.umdNm} ${item.aptNm}`;

        geocoder.addressSearch(fullAddr, (result, status) => {
          if (status === window.kakao.maps.services.Status.OK && mapInstance.current) {
            const coords = new window.kakao.maps.LatLng(result[0].y, result[0].x);

            // 1. Create a beautiful custom Marker
            const marker = new window.kakao.maps.Marker({
              map: mapInstance.current,
              position: coords,
              title: item.aptNm
            });

            // 2. Create custom glassmorphism HTML Overlay for popup
            const overlayContent = document.createElement('div');
            overlayContent.style.cssText = `
              background: rgba(15, 15, 15, 0.95);
              border: 1px solid rgba(255, 255, 255, 0.1);
              padding: 8px 12px;
              border-radius: 8px;
              color: white;
              font-family: sans-serif;
              font-size: 0.75rem;
              box-shadow: 0 10px 20px rgba(0,0,0,0.5);
              transform: translate(-50%, -105%);
              pointer-events: auto;
              min-width: 140px;
            `;
            overlayContent.innerHTML = `
              <div style="font-weight: 700; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 4px; margin-bottom: 4px;">
                ${item.aptNm}
              </div>
              <div style="color: var(--accent); font-weight: 700; font-size: 0.8rem;">
                ${formatKoreanPrice(item.dealAmount)}
              </div>
              <div style="color: var(--text-muted); font-size: 0.65rem; margin-top: 2px;">
                ${item.umdNm} | ${parseFloat(item.excluUseAr).toFixed(1)}㎡ (${getPyeong(item.excluUseAr)}평)
              </div>
            `;

            // Close button inside overlay
            const closeBtn = document.createElement('span');
            closeBtn.innerHTML = '✕';
            closeBtn.style.cssText = 'position: absolute; top: 4px; right: 8px; cursor: pointer; color: var(--text-muted); font-size: 0.65rem;';
            closeBtn.onclick = () => customOverlay.setMap(null);
            overlayContent.appendChild(closeBtn);

            // Clicking overlay triggers item selection
            overlayContent.onclick = (e) => {
              e.stopPropagation();
              if (onItemClick) onItemClick(item);
            };

            const customOverlay = new window.kakao.maps.CustomOverlay({
              position: coords,
              content: overlayContent,
              xAnchor: 0.5,
              yAnchor: 0.0
            });

            // Show overlay on marker click
            window.kakao.maps.event.addListener(marker, 'click', () => {
              // Hide all other overlays first
              kakaoCustomOverlays.current.forEach(o => o.setMap(null));
              customOverlay.setMap(mapInstance.current);
              if (onItemClick) onItemClick(item);
            });

            kakaoMarkers.current.push(marker);
            kakaoCustomOverlays.current.push(customOverlay);
          }
          completed++;
          setGeocodedCount(completed);
          if (completed === uniqueApts.length) {
            setIsGeocoding(false);
          }
        });
      });

      if (uniqueApts.length === 0) setIsGeocoding(false);
    } else {
      // Fallback: Leaflet Markers
      if (!markerGroupRef.current) return;
      markerGroupRef.current.clearLayers();

      const geocodeQueue = async () => {
        let count = 0;
        for (let i = 0; i < uniqueApts.length; i++) {
          const item = uniqueApts[i];
          const fullAddr = `${sidoName} ${sigunguName} ${item.umdNm} ${item.aptNm}`;
          let lat = null;
          let lon = null;

          if (geocodeCache[fullAddr]) {
            lat = geocodeCache[fullAddr].lat;
            lon = geocodeCache[fullAddr].lon;
          } else {
            try {
              // Attempt exact geocoding first
              await new Promise(resolve => setTimeout(resolve, 400));
              let res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(fullAddr)}&format=json&limit=1`);
              let data = await res.json();
              if (data && data.length > 0) {
                lat = parseFloat(data[0].lat);
                lon = parseFloat(data[0].lon);
                geocodeCache[fullAddr] = { lat, lon };
              } else {
                // Fallback to Dong geocoding
                const dongAddr = `${sidoName} ${sigunguName} ${item.umdNm}`;
                if (geocodeCache[dongAddr]) {
                  // Add jitter (around 200m offset) so multiple markers in the same Dong don't overlap completely
                  lat = geocodeCache[dongAddr].lat + (Math.random() - 0.5) * 0.005;
                  lon = geocodeCache[dongAddr].lon + (Math.random() - 0.5) * 0.005;
                } else {
                  res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(dongAddr)}&format=json&limit=1`);
                  data = await res.json();
                  if (data && data.length > 0) {
                    const baseLat = parseFloat(data[0].lat);
                    const baseLon = parseFloat(data[0].lon);
                    geocodeCache[dongAddr] = { lat: baseLat, lon: baseLon };
                    lat = baseLat + (Math.random() - 0.5) * 0.005;
                    lon = baseLon + (Math.random() - 0.5) * 0.005;
                  }
                }
              }
            } catch (e) {
              console.error("OSM geocode failed:", e);
            }
          }

          if (lat && lon && mapInstance.current && markerGroupRef.current) {
            const customIcon = window.L.divIcon({
              className: 'custom-map-marker',
              html: `<div style="width: 14px; height: 14px; background-color: var(--primary); border: 2px solid white; border-radius: 50%; box-shadow: 0 0 10px var(--primary); cursor: pointer;"></div>`,
              iconSize: [14, 14],
              iconAnchor: [7, 7]
            });

            const marker = window.L.marker([lat, lon], { icon: customIcon }).addTo(markerGroupRef.current);
            marker.bindPopup(`
              <div style="font-family: inherit; color: #111; padding: 4px; font-size: 0.8rem; min-width: 130px;">
                <strong>${item.aptNm}</strong>
                <div style="margin-top: 4px; color: var(--primary-hover); font-weight: 700;">평균: ${formatKoreanPrice(item.dealAmount)}</div>
                <div style="font-size: 0.7rem; color: #666; margin-top: 2px;">${item.umdNm} | ${parseFloat(item.excluUseAr).toFixed(1)}㎡ (${getPyeong(item.excluUseAr)}평)</div>
              </div>
            `);

            marker.on('click', () => {
              if (onItemClick) onItemClick(item);
            });
          }
          count++;
          setGeocodedCount(count);
        }
        setIsGeocoding(false);
      };

      geocodeQueue();
    }
  }, [items, isMapLoaded, useKakao, sidoName, sigunguName]);

  // 5. Focus on selected item
  useEffect(() => {
    if (!mapInstance.current || !selectedItem || !isMapLoaded) return;

    const focusSelectedItem = async () => {
      const fullAddr = `${sidoName} ${sigunguName} ${selectedItem.umdNm} ${selectedItem.aptNm}`;

      if (useKakao) {
        const geocoder = new window.kakao.maps.services.Geocoder();
        geocoder.addressSearch(fullAddr, (result, status) => {
          if (status === window.kakao.maps.services.Status.OK && mapInstance.current) {
            const coords = new window.kakao.maps.LatLng(result[0].y, result[0].x);
            mapInstance.current.setCenter(coords);
            mapInstance.current.setLevel(3); // Zoom in close

            // Temporarily show custom overlay or animate
            const highlightOverlayContent = document.createElement('div');
            highlightOverlayContent.style.cssText = `
              width: 50px;
              height: 50px;
              border: 3px dashed var(--accent);
              border-radius: 50%;
              animation: spin 6s linear infinite, ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
              transform: translate(-50%, -50%);
              pointer-events: none;
            `;
            const highlightOverlay = new window.kakao.maps.CustomOverlay({
              position: coords,
              content: highlightOverlayContent,
              xAnchor: 0.5,
              yAnchor: 0.5
            });
            highlightOverlay.setMap(mapInstance.current);
            setTimeout(() => highlightOverlay.setMap(null), 3000);
          }
        });
      } else {
        // Leaflet selected item focus
        let lat = null;
        let lon = null;
        if (geocodeCache[fullAddr]) {
          lat = geocodeCache[fullAddr].lat;
          lon = geocodeCache[fullAddr].lon;
        } else {
          try {
            const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(fullAddr)}&format=json&limit=1`);
            const data = await res.json();
            if (data && data.length > 0) {
              lat = parseFloat(data[0].lat);
              lon = parseFloat(data[0].lon);
              geocodeCache[fullAddr] = { lat, lon };
            }
          } catch (e) {
            console.error("OSM geocode failed for focus:", e);
          }
        }

        if (lat && lon && mapInstance.current) {
          mapInstance.current.setView([lat, lon], 16);
          const pulseCircle = window.L.circle([lat, lon], {
            radius: 40,
            color: 'var(--accent)',
            fillColor: 'var(--accent)',
            fillOpacity: 0.3,
            weight: 1.5
          }).addTo(mapInstance.current);
          setTimeout(() => {
            if (mapInstance.current) mapInstance.current.removeLayer(pulseCircle);
          }, 3000);
        }
      }
    };

    focusSelectedItem();
  }, [selectedItem, isMapLoaded, useKakao]);

  return (
    <div className="card glass map-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', height: '480px', position: 'relative' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 className="card-title" style={{ margin: 0, fontSize: '1.1rem', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <MapPin size={18} color="var(--primary)" />
          아파트 실거래 분포 지도
          {useKakao && (
            <span style={{ 
              fontSize: '0.65rem', 
              background: 'rgba(253, 224, 71, 0.15)', 
              color: '#fde047', 
              padding: '2px 6px', 
              borderRadius: '4px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '3px',
              marginLeft: '6px'
            }}>
              <Sparkles size={10} /> KAKAO MAP
            </span>
          )}
        </h3>
        
        {/* Loading status */}
        <AnimatePresence>
          {isGeocoding && (
            <motion.div 
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: 'var(--text-muted)' }}
            >
              <Loader2 size={12} className="spin" />
              <span>단지 위치 지오코딩 중... ({geocodedCount}개)</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Map Element */}
      <div 
        ref={mapRef} 
        style={{ 
          flex: 1, 
          borderRadius: '12px', 
          border: '1px solid var(--border)', 
          overflow: 'hidden', 
          zIndex: 5,
          background: '#0a0a0a'
        }} 
      />

      {/* Footer Instructions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
        <Info size={12} />
        <span>
          {useKakao 
            ? "카카오 공식 주소 데이터매칭을 사용 중입니다. 단지 마커를 클릭하시면 상세 요약 글래스 팝업이 표시됩니다." 
            : "인증키 미감지로 오픈맵 모드로 작동 중입니다. 마커 클릭 시 간략한 가격 팝업이 노출됩니다."}
        </span>
      </div>
    </div>
  );
}
