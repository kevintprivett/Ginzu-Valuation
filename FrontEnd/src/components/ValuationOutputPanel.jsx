import { lazy } from 'react';
import { useSelector } from 'react-redux';
import {
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Stack,
  Box,
} from '@mui/material';

import valueCompany from '../utils/valueCompany';
import useMarket from '../utils/useMarket';
import LazyPart from './LazyPart';

const ValuationCharts = lazy(() => import('./ValuationCharts'));

const SmallTableCell = (props) => (
  <TableCell
    size="small"
    padding="none"
    sx={{
      fontSize: '0.75rem',
      py: 1,
    }}
  >
    {props.children}
  </TableCell>
);

const PopulatedTableRow = ({ data, label, prefix, suffix, wrapper }) => (
  <TableRow>
    <SmallTableCell>{label}</SmallTableCell>
    {data.map((item, idx) =>
      isNaN(item) ? (
        <SmallTableCell key={`${label}${idx}`} />
      ) : (
        <SmallTableCell
          key={`${label}${idx}`}
        >{`${prefix}${wrapper(item)}${suffix}`}</SmallTableCell>
      )
    )}
  </TableRow>
);

const ValuationOutputPanel = () => {
  const company = useSelector((state) => state.company);

  const market = useMarket();

  const {
    projections,
    terminalValue,
    pvTerminalValue,
    pvCf,
    sumOfPv,
    failureProceeds,
    valueOfOperatingAssets,
    valueOfEquity,
    valueOfOptions,
    valueOfEquityCommon,
    valuePerShare,
    priceValue,
  } = valueCompany(company, market);

  const decimalWrapper = (input) => input.toFixed(2);
  const currencyWrapper = (input) =>
    input.toLocaleString('en-US', {
      maximumFractionDigits: 2,
    });

  return (
    <Box
      sx={{
        padding: 2,
      }}
    >
      <TableContainer
        sx={{
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Table>
          <TableHead>
            <TableRow>
              <SmallTableCell />
              <SmallTableCell>Base Year</SmallTableCell>
              <SmallTableCell>Next Year</SmallTableCell>
              <SmallTableCell>+2</SmallTableCell>
              <SmallTableCell>+3</SmallTableCell>
              <SmallTableCell>+4</SmallTableCell>
              <SmallTableCell>+5</SmallTableCell>
              <SmallTableCell>+6</SmallTableCell>
              <SmallTableCell>+7</SmallTableCell>
              <SmallTableCell>+8</SmallTableCell>
              <SmallTableCell>+9</SmallTableCell>
              <SmallTableCell>+10</SmallTableCell>
              <SmallTableCell>Terminal</SmallTableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            <PopulatedTableRow
              data={projections.revenueGrowthRate}
              label="Revenue Growth Rate"
              prefix=""
              suffix="%"
              wrapper={decimalWrapper}
            />
            <PopulatedTableRow
              data={projections.revenue}
              label="Revenues"
              prefix="$"
              suffix="MM"
              wrapper={currencyWrapper}
            />
            <PopulatedTableRow
              data={projections.operatingMargin}
              label="EBIT Margin"
              prefix=""
              suffix="%"
              wrapper={decimalWrapper}
            />
            <PopulatedTableRow
              data={projections.ebit}
              label="EBIT"
              prefix="$"
              suffix="MM"
              wrapper={currencyWrapper}
            />
            <PopulatedTableRow
              data={projections.taxRate}
              label="Tax Rate"
              prefix=""
              suffix="%"
              wrapper={decimalWrapper}
            />
            <PopulatedTableRow
              data={projections.taxExpense}
              label="Tax Expense"
              prefix="$"
              suffix="MM"
              wrapper={currencyWrapper}
            />
            <PopulatedTableRow
              data={projections.reinvestmentExpense}
              label="Reinvestment Expense"
              prefix="$"
              suffix="MM"
              wrapper={currencyWrapper}
            />
            <PopulatedTableRow
              data={projections.fcff}
              label="FCFF"
              prefix="$"
              suffix="MM"
              wrapper={currencyWrapper}
            />
            <PopulatedTableRow
              data={projections.nol}
              label="NOL"
              prefix="$"
              suffix="MM"
              wrapper={currencyWrapper}
            />
            <PopulatedTableRow
              data={projections.coc}
              label="Cost of Capital"
              prefix=""
              suffix="%"
              wrapper={decimalWrapper}
            />
            <PopulatedTableRow
              data={projections.discountFactor}
              label="Cumulated Discount Factor"
              prefix=""
              suffix="%"
              wrapper={decimalWrapper}
            />
            <PopulatedTableRow
              data={projections.pvFcff}
              label="PV(FCFF)"
              prefix="$"
              suffix="MM"
              wrapper={currencyWrapper}
            />
            <PopulatedTableRow
              data={projections.salesCap}
              label="Sales to Capital"
              prefix=""
              suffix=""
              wrapper={decimalWrapper}
            />
            <PopulatedTableRow
              data={projections.investedCapital}
              label="Invested Capital"
              prefix="$"
              suffix="MM"
              wrapper={currencyWrapper}
            />
            <PopulatedTableRow
              data={projections.roic}
              label="ROIC"
              prefix=""
              suffix="%"
              wrapper={decimalWrapper}
            />
          </TableBody>
        </Table>
      </TableContainer>
      <br />
      <Stack
        spacing={2}
        direction="row"
        sx={{
          alignItems: 'center',
        }}
      >
        <TableContainer
          sx={{
            width: 400,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Table>
            <TableBody>
              <TableRow>
                <TableCell>Terminal Value</TableCell>
                <TableCell>{`$${currencyWrapper(terminalValue)}MM`}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>PV(Terminal Value)</TableCell>
                <TableCell>{`$${currencyWrapper(pvTerminalValue)}MM`}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>PV(Cash Flow over 10 Years)</TableCell>
                <TableCell>{`$${currencyWrapper(pvCf)}MM`}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Sum of PV</TableCell>
                <TableCell>{`$${currencyWrapper(sumOfPv)}MM`}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Probability of Failure</TableCell>
                <TableCell>{`${decimalWrapper(company.failureChance)}%`}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Proceeds if Firm Fails</TableCell>
                <TableCell>{`$${currencyWrapper(failureProceeds)}MM`}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Value of Operating Assets</TableCell>
                <TableCell>{`$${currencyWrapper(valueOfOperatingAssets)}MM`}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>- Debt</TableCell>
                <TableCell>{`$${currencyWrapper(company.debt['Q10'])}MM`}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>- Minority Interests</TableCell>
                <TableCell>
                  {`$${currencyWrapper(company.minorityInterests['Q10'])}MM`}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell>+ Cash</TableCell>
                <TableCell>{`$${currencyWrapper(company.cash['Q10'])}MM`}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Value of Equity</TableCell>
                <TableCell>{`$${currencyWrapper(valueOfEquity)}MM`}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>- Value of Options</TableCell>
                <TableCell>{`$${currencyWrapper(valueOfOptions)}MM`}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Value of Equity in Common Stock</TableCell>
                <TableCell>{`$${currencyWrapper(valueOfEquityCommon)}MM`}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Shares Outstanding</TableCell>
                <TableCell>{`${company.shares.toLocaleString('US-en')} million`}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
        <Stack>
          <LazyPart name="charts">
            <ValuationCharts
              pvTerminalValue={pvTerminalValue}
              pvCf={pvCf}
              failureChance={company.failureChance}
              failureProceeds={failureProceeds}
              debt={company.debt['Q10']}
              minorityInterests={company.minorityInterests['Q10']}
              cash={company.cash['Q10']}
              valueOfOptions={valueOfOptions}
              valueOfEquityCommon={valueOfEquityCommon}
              projectedRevenue={projections.revenue}
              projectedEbit={projections.ebit}
              projectedFcff={projections.fcff}
            />
          </LazyPart>
        </Stack>
      </Stack>
      <br />
      <Stack
        padding={2}
        sx={{
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Typography variant="h4">
          Value per Share = {`$${currencyWrapper(valuePerShare)}`}
        </Typography>
        <Typography variant="h4">
          Price per Share = {`$${currencyWrapper(company.stockPrice)}`}
        </Typography>
        <Typography variant="h4">
          Price / Value = {`${decimalWrapper(priceValue)}%`}
        </Typography>
      </Stack>
    </Box>
  );
};

export default ValuationOutputPanel;
