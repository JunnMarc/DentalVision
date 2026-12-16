const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

export function formatCurrency(value) {
  if (value == null || value === '') return '—';
  const amount = Number(value);
  return Number.isFinite(amount) ? peso.format(amount) : '—';
}
