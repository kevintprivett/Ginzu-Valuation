import { useTheme } from '@mui/material/styles';
import {
  BarChart,
  Bar,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Legend,
  Label,
  ReferenceLine,
} from 'recharts';

const ValuationBarChart = ({
  pvTerminalValue,
  pvCf,
  failureChance,
  failureProceeds,
  debt,
  minorityInterests,
  cash,
  valueOfOptions,
  valueOfEquityCommon,
}) => {
  const theme = useTheme();

  const primaryColor = theme.palette.primary.main;

  const failureValue =
    (failureChance * (failureProceeds - (pvTerminalValue + pvCf))) / 100;

  const data = [
    { name: 'PV(TV)', value: pvTerminalValue },
    { name: 'PV(CF)', value: pvCf },
    { name: 'Failure', value: failureValue },
    { name: 'Debt', value: -debt },
    { name: 'Minority', value: -minorityInterests },
    { name: 'Cash', value: cash },
    { name: 'Options', value: -valueOfOptions },
    { name: 'Total Value', value: valueOfEquityCommon },
  ];

  return (
    <BarChart
      width={600}
      height={400}
      margin={{
        top: 20,
        bottom: 10,
        right: 5,
        left: 50,
      }}
      data={data}
    >
      <Bar dataKey="value">
        {data.map((entry, index) => (
          <Cell
            key={`cell-${index}`}
            fill={entry.value < 0 ? 'red' : 'green'}
          />
        ))}
      </Bar>
      <XAxis
        dataKey="name"
        stroke={primaryColor}
        angle={90}
        height={100}
        dx={6}
        dy={50}
        padding="gap"
        label={{
          value: 'Valuation Component',
          position: 'insideBottom',
          fill: primaryColor,
          dy: 10,
        }}
      />
      <YAxis
        stroke={primaryColor}
        padding={{ top: 20, bottom: 20 }}
        label={{
          value: 'Value in $MM',
          position: {
            x: 55,
            y: -5,
          },
          fill: primaryColor,
        }}
      />
      <ReferenceLine y={0} stroke={primaryColor} strokeWidth={1} />
    </BarChart>
  );
};

const CashFlowLineChart = ({
  projectedRevenue,
  projectedEbit,
  projectedFcff,
}) => {
  const theme = useTheme();

  const primaryColor = theme.palette.primary.main;

  let data = [];
  for (let i = 1; i < projectedRevenue.length - 1; ++i) {
    data.push({
      name: `+${i}`,
      revenue: projectedRevenue[i],
      ebit: projectedEbit[i],
      fcff: projectedFcff[i],
    });
  }

  data.push({
    name: 'Term',
    revenue: projectedRevenue[11],
    ebit: projectedEbit[11],
    fcff: projectedFcff[11],
  });

  return (
    <LineChart
      width={600}
      height={400}
      margin={{
        top: 20,
        bottom: 20,
        right: 5,
        left: 50,
      }}
      data={data}
    >
      <Line dataKey="revenue" fill="green" stroke="green" />
      <Line dataKey="ebit" fill="yellow" stroke="yellow" />
      <Line dataKey="fcff" fill="white" stroke="white" />
      <XAxis
        dataKey="name"
        stroke={primaryColor}
        padding={{ right: 10 }}
        label={{
          value: 'Year',
          position: 'bottom',
          fill: primaryColor,
        }}
      />
      <YAxis
        stroke={primaryColor}
        padding={{ top: 20, bottom: 20 }}
        label={{
          value: 'Value in $MM',
          position: {
            x: 55,
            y: -5,
          },
          fill: primaryColor,
        }}
      />
      <Legend layout="vertical" align="right" verticalAlign="middle" />
      <ReferenceLine y={0} stroke={primaryColor} strokeWidth={1} />
    </LineChart>
  );
};

const ValuationCharts = (props) => (
  <>
    <ValuationBarChart {...props} />
    <CashFlowLineChart {...props} />
  </>
);

export default ValuationCharts;
