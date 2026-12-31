export const formatNumber = (value, digits = 3) =>
  (typeof value === 'number'
    ? (Number(value.toFixed(digits)) + 0).toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    : '–');

export const formatP = (value) => (typeof value === 'number' && value < 0.001 ? '< 0,001' : formatNumber(value));
