const manualTickerMap = {
  REL: { eodhd: 'REL.LSE', finnhub: 'REL.L', region: 'UK' },
  SGRO: { eodhd: 'SGRO.LSE', finnhub: 'SGRO.L', region: 'UK' },
  HWG: { eodhd: 'HWG.LSE', finnhub: 'HWG.L', region: 'UK' },
  CWR: { eodhd: 'CWR.LSE', finnhub: 'CWR.L', region: 'UK' },
  NDX1: { eodhd: 'NDX1.XETRA', finnhub: 'NDX1.DE', region: 'EU' },
  AEDAS: { eodhd: 'AEDAS.MC', finnhub: 'AEDAS.MC', region: 'EU' }
};

module.exports = { manualTickerMap };
