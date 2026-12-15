import React from 'react';
import { MapPin, Home } from 'lucide-react';
import { formatUserAddress } from '../../utils/locations';

export const LocationSelector = ({
  location = {},
  onChange,
  requireStreet = false,
  label = 'Full Address',
  placeholder = 'e.g. 23 Allen Avenue, Ikeja, Lagos',
}) => {
  const currentAddress =
    location.address !== undefined ? location.address : formatUserAddress(location);

  const handleAddressChange = (val) => {
    onChange({
      ...location,
      address: val,
      street: val,
      location: val,
      state: '',
      lga: '',
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', width: '100%' }}>
      <div className="app-input-group" style={{ marginBottom: 0, minWidth: 0 }}>
        <label
          className="app-label"
          style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem' }}
        >
          <MapPin size={13} color="var(--color-accent)" />
          {label} {requireStreet ? '*' : ''}
        </label>
        <input
          type="text"
          value={currentAddress}
          onChange={(e) => handleAddressChange(e.target.value)}
          placeholder={placeholder}
          className="app-input"
          required={requireStreet}
          style={{ minWidth: 0, width: '100%', boxSizing: 'border-box', fontSize: '15px' }}
        />
      </div>

      <div className="app-input-group" style={{ marginBottom: 0, minWidth: 0 }}>
        <label
          className="app-label"
          style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem' }}
        >
          <Home size={13} color="#d4af37" /> Apartment, Suite or Landmark (Optional)
        </label>
        <input
          type="text"
          value={location.houseNumber || ''}
          onChange={(e) => onChange({ ...location, houseNumber: e.target.value })}
          placeholder="e.g. Suite 4B, beside GTBank"
          className="app-input"
          style={{ minWidth: 0, width: '100%', boxSizing: 'border-box', fontSize: '15px' }}
        />
      </div>
    </div>
  );
};
