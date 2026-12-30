import { useMemo } from 'react';
import marketData from './marketData';
import { rfrApi } from '../services/apiService';

// The market data the calculations take as an argument, for components. The
// risk-free rate is undefined until it has been fetched
const useMarket = () => {
  const { data: riskFreeRate } = rfrApi.endpoints.getRfr.useQuery();

  return useMemo(() => ({ ...marketData, riskFreeRate }), [riskFreeRate]);
};

export default useMarket;
