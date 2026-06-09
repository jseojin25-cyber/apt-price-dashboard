const fs = require('fs');
const env = fs.readFileSync('.env', 'utf-8');
const keyMatch = env.match(/key\s*=\s*["']?([^"'\n\r]+)["']?/i);
const key = keyMatch ? keyMatch[1] : '';

const url = 'https://api.allorigins.win/raw?url=' + encodeURIComponent('https://apis.data.go.kr/1613000/RTMSDataSvcAptTrade/getRTMSDataSvcAptTrade?serviceKey=' + key + '&LAWD_CD=11110&DEAL_YMD=201512&_type=json');

fetch(url)
  .then(r => {
    console.log('Status:', r.status);
    return r.text();
  })
  .then(t => console.log('Response:', t.substring(0, 200)))
  .catch(e => console.log('Error:', e));
