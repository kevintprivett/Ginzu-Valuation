import { useTheme } from '@mui/material/styles';
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Legend,
  Label,
  ReferenceLine,
} from 'recharts';

import {
  projectRevenueGrowthRate,
  projectOperatingMargin,
  projectSalesCap,
  projectCoc,
  projectTaxRate,
} from '../utils/financialCalculations';
import valueCompany from '../utils/valueCompany';
import useMarket from '../utils/useMarket';

const ProjectionChart = ({ company, label }) => {
  const theme = useTheme();
  const market = useMarket();

  const primaryColor = theme.palette.primary.main;

  let inputData;
  let industryAverage = market.industries[company.industry];
  let unit = '%';
  switch (label) {
    case 'Revenue Growth Rate':
      inputData = projectRevenueGrowthRate(company, market);
      inputData = inputData.slice(0, inputData.length - 1);
      industryAverage = industryAverage['Revenue Growth Rate'];
      break;
    case 'Operating Margin':
      inputData = projectOperatingMargin(company);
      inputData = inputData.slice(0, inputData.length - 1);
      industryAverage = industryAverage['Operating Margin'];
      break;
    case 'Sales to Capital Ratio':
      inputData = projectSalesCap(company);
      inputData = inputData.slice(0, inputData.length - 1);
      industryAverage = industryAverage['Sales Cap Ratio'];
      unit = '';
      break;
    case 'Cost of Capital':
      inputData = projectCoc(company, market);
      inputData = inputData.slice(0, inputData.length - 1);
      industryAverage = industryAverage['Cost of Capital'];
      break;
    case 'Return on Capital':
      inputData = valueCompany(company, market).projections.roic;
      inputData = inputData.slice(0, inputData.length - 1);
      industryAverage = industryAverage['ROIC'];
      break;
    case 'Effective Tax Rate':
      inputData = projectTaxRate(company, market);
      inputData = inputData.slice(0, inputData.length - 1);
      industryAverage = industryAverage['Tax Rate'];
      break;
    default:
      inputData = [];
  }

  if (inputData.length === 0) {
    return <></>;
  }

  let data = [];

  inputData.forEach((elem, index) => {
    data.push({ x: index, y: elem });
  });
  //dataMin => (Math.min(Math.floor(dataMin), Math.floor(industryAverage))),

  return (
    <LineChart
      width={600}
      height={300}
      margin={{
        top: 10,
        bottom: 10,
        right: 5,
        left: 5,
      }}
      data={data}
    >
      <CartesianGrid stroke={primaryColor} strokeDasharray="4 8" />
      <Line dataKey="y" stroke="#5C946E" strokeWidth={2} />
      <XAxis
        dataKey="x"
        stroke={primaryColor}
        label={{
          value: 'Year',
          position: {
            x: '50%',
            y: 40,
          },
          fill: primaryColor,
        }}
      />
      <YAxis
        stroke={primaryColor}
        padding={{ top: 20, bottom: 20 }}
        unit={unit}
        domain={[
          0,
          (dataMax) => Math.max(Math.ceil(dataMax), Math.ceil(industryAverage)),
        ]}
        label={{
          value: label,
          angle: -90,
          position: {
            x: 15,
            y: 40,
          },
          fill: primaryColor,
        }}
      />
      <ReferenceLine
        y={industryAverage}
        label={{
          value: 'Industry Average',
          fill: primaryColor,
          position: 'top',
        }}
        stroke="red"
        strokeDasharray="8 4"
      />
    </LineChart>
  );
};

export default ProjectionChart;
