import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { RoleSelection } from './RoleSelection';
import { SEOHead } from '../components/common/SEOHead';
import { PremiumLoadingScreen } from '../components/common/PremiumLoadingScreen';

export const Home = () => {
  const { isAuthenticated, role } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      if (role === 'staff') {
        navigate('/expert-dashboard', { replace: true });
      } else if (role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/customer-dashboard', { replace: true });
      }
    }
  }, [isAuthenticated, role, navigate]);

  return (
    <>
      <SEOHead
        title="Style Corner | Premium Salon, Barber & Beauty Atelier"
        description="Connect with verified barbers, hair braiders, lash techs, nail artists, and wig stylists. Secure escrow booking and seamless service across Lagos and Ibadan."
      />
      {!isAuthenticated && <PremiumLoadingScreen />}
      <RoleSelection />
    </>
  );
};

export default Home;
