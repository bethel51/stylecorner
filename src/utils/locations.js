// Pure address & proximity utilities (manual free-text addresses supported everywhere)

export const formatUserAddress = (source = {}) => {
  if (!source) return '';
  if (source.businessAddress && String(source.businessAddress).trim()) {
    return String(source.businessAddress).trim();
  }
  if (source.address && String(source.address).trim()) {
    return String(source.address).trim();
  }
  const combined = [source.houseNumber, source.street, source.lga, source.state]
    .map((v) => String(v || '').trim())
    .filter(Boolean)
    .join(', ');
  if (combined) return combined;
  return String(source.location || '').trim();
};

// Token overlap matcher for manually typed addresses / neighborhoods
export const isMatchingAddress = (addr1, addr2) => {
  if (!addr1 || !addr2) return false;
  const stopWords = new Set(['road', 'street', 'avenue', 'close', 'estate', 'nigeria', 'state', 'phase', 'zone', 'plot', 'suite', 'flat', 'house']);
  const tokens1 = String(addr1)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !stopWords.has(t));
  const clean2 = String(addr2).toLowerCase();
  if (tokens1.length === 0) return false;
  return tokens1.some((tok) => clean2.includes(tok));
};

// Backwards-compatible helpers normalized cleanly on free-text strings
export const isSameLga = (lga1, lga2) => {
  if (!lga1 || !lga2) return false;
  const clean1 = String(lga1).toLowerCase().replace(/[^a-z0-9]/g, '');
  const clean2 = String(lga2).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!clean1 || !clean2) return false;
  return clean1.includes(clean2) || clean2.includes(clean1) || isMatchingAddress(lga1, lga2);
};

export const isSameState = (state1, state2) => {
  if (!state1 || !state2) return false;
  return isMatchingAddress(state1, state2);
};
