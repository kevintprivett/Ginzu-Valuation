import { lazy, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Typography,
  Grid,
  Stack,
  Box,
  TextField,
  Select,
  MenuItem,
  Checkbox,
} from '@mui/material';
import { NumericFormat } from 'react-number-format';

import { update } from '../reducers/companyReducer';
import {
  calculateRevenueGrowthRate,
  calculateLongRevenueGrowthRate,
  calculateOperatingMargin,
  calculateSalesCapRatio,
  calculateCostOfCapital,
  calculateCostOfCapitalLong,
  calculateReturnOnCapital,
  calculateReturnOnCapitalLong,
  calculateRiskFreeRateLong,
} from '../utils/financialCalculations';
import marketData from '../utils/marketData';
import { rfrApi } from '../services/apiService';
import LazyPart from './LazyPart';
import useMarket from '../utils/useMarket';

const ProjectionChart = lazy(() => import('./ProjectionChart'));

const textFieldProps = {
  variant: 'outlined',
  size: 'small',
};

const textFieldDisabledProps = {
  variant: 'outlined',
  size: 'small',
  disabled: true,
};

const SimpleRow = ({
  value,
  override,
  label,
  currentYear,
  defaultLongValue,
  handleValueChange,
  handleOverrideChange,
  handleClick,
  prefix,
  suffix,
}) => {
  return (
    <>
      <Grid
        size={2}
        onClick={() => {
          handleClick(label);
        }}
      >
        <Typography variant="body1" align="center">
          {label}
        </Typography>
      </Grid>
      <Grid
        size={2}
        onClick={() => {
          handleClick(label);
        }}
      >
        <Typography variant="body1" align="center">
          {currentYear}
        </Typography>
      </Grid>
      <Grid
        size={4}
        onFocus={() => {
          handleClick(label);
        }}
      />
      <Grid
        size={2}
        onFocus={() => {
          handleClick(label);
        }}
      >
        <NumericFormat
          value={
            override === null || override === true ? value : defaultLongValue
          }
          prefix={prefix}
          suffix={suffix}
          thousandSeparator
          decimalScale={2}
          fixedDecimalScale
          onValueChange={(values) => {
            handleValueChange(values.floatValue);
          }}
          customInput={TextField}
          {...((!override || override === true) && textFieldProps)}
          {...(override === false && textFieldDisabledProps)}
        />
      </Grid>
      <Grid
        size={1}
        onFocus={() => {
          handleClick(label);
        }}
      >
        <Checkbox
          checked={override}
          onChange={(event) => handleOverrideChange(event.target.checked)}
        />
      </Grid>
    </>
  );
};

const ObjectRow = ({
  object,
  override,
  label,
  currentYear,
  defaultLongValue,
  handleValueChange,
  handleOverrideChange,
  handleClick,
  prefix,
  suffix,
}) => {
  return (
    <>
      <Grid
        size={2}
        onClick={() => {
          handleClick(label);
        }}
      >
        <Typography variant="body1" align="center">
          {label}
        </Typography>
      </Grid>
      <Grid
        size={2}
        onClick={() => {
          handleClick(label);
        }}
      >
        <Typography variant="body1" align="center">
          {currentYear}
        </Typography>
      </Grid>
      <Grid
        size={2}
        onFocus={() => {
          handleClick(label);
        }}
      >
        <NumericFormat
          value={object['next']}
          prefix={prefix}
          suffix={suffix}
          thousandSeparator
          onValueChange={(values) => {
            handleValueChange('next', values.floatValue);
          }}
          customInput={TextField}
          {...textFieldProps}
        />
      </Grid>
      <Grid
        size={2}
        onFocus={() => {
          handleClick(label);
        }}
      >
        <NumericFormat
          value={object['mid']}
          prefix={prefix}
          suffix={suffix}
          thousandSeparator
          onValueChange={(values) => {
            handleValueChange('mid', values.floatValue);
          }}
          customInput={TextField}
          {...textFieldProps}
        />
      </Grid>
      <Grid
        size={2}
        onFocus={() => {
          handleClick(label);
        }}
      >
        <NumericFormat
          value={
            override === null || override === true
              ? object['long']
              : defaultLongValue
          }
          prefix={prefix}
          suffix={suffix}
          thousandSeparator
          onValueChange={(values) => {
            handleValueChange('long', values.floatValue);
          }}
          customInput={TextField}
          {...((!override || override === true) && textFieldProps)}
          {...(override === false && textFieldDisabledProps)}
        />
      </Grid>
      <Grid
        size={1}
        onFocus={() => {
          handleClick(label);
        }}
      >
        {override !== null && (
          <Checkbox
            checked={override}
            onChange={(event) => handleOverrideChange(event.target.checked)}
          />
        )}
      </Grid>
    </>
  );
};

const TitleRow = () => {
  return (
    <>
      <Grid size={2} />
      <Grid size={2}>
        <Typography variant="body1" align="center">
          Current Year
        </Typography>
      </Grid>
      <Grid size={2}>
        <Typography variant="body1" align="center">
          Next Year
        </Typography>
      </Grid>
      <Grid size={2}>
        <Typography variant="body1" align="center">
          Years 2-5
        </Typography>
      </Grid>
      <Grid size={2}>
        <Typography variant="body1" align="center">
          Long Term (Years 10+)
        </Typography>
      </Grid>
      <Grid size={1}>
        <Typography variant="body1" align="center">
          Override?
        </Typography>
      </Grid>
    </>
  );
};

const FutureProjectionsPanel = () => {
  const dispatch = useDispatch();
  const company = useSelector((state) => state.company);
  const market = useMarket();
  const [chartSelect, setChartSelect] = useState('');

  const { data: rfrData, isLoading } = rfrApi.endpoints.getRfr.useQuery();

  const rfr = isLoading ? 0 : rfrData;

  const handleChange = (key, value) => {
    dispatch(
      update({
        key: key,
        value: value,
      })
    );
  };

  const handleObjectChange = (key, value, property) => {
    const object = company[key];
    const newObject = { ...object };
    newObject[property] = value;
    handleChange(key, newObject);
  };

  const handleClick = (label) => {
    setChartSelect(label);
  };

  return (
    <Box
      sx={{
        flexGrow: 1,
        width: '100%',
      }}
    >
      <Grid
        container
        spacing={2}
        columns={11}
        justifyContent="center"
        textAlign="center"
        sx={{
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <TitleRow />
        <ObjectRow
          object={company.revenueGrowth}
          override={company.overrides.revenueGrowth}
          label="Revenue Growth Rate"
          currentYear={`${calculateRevenueGrowthRate(company).toFixed(2)}%`}
          defaultLongValue={calculateLongRevenueGrowthRate(company, market)}
          handleValueChange={(property, value) =>
            handleObjectChange('revenueGrowth', value, property)
          }
          handleOverrideChange={(value) =>
            handleObjectChange('overrides', value, 'revenueGrowth')
          }
          handleClick={handleClick}
          prefix=""
          suffix="%"
        />
        <ObjectRow
          object={company.operatingMargin}
          override={null}
          label="Operating Margin"
          currentYear={`${calculateOperatingMargin(company).toFixed(2)}%`}
          handleValueChange={(property, value) =>
            handleObjectChange('operatingMargin', value, property)
          }
          handleOverrideChange={null}
          handleClick={handleClick}
          prefix=""
          suffix="%"
        />
        <ObjectRow
          object={company.salesCap}
          override={null}
          label="Sales to Capital Ratio"
          currentYear={`${calculateSalesCapRatio(company).toFixed(2)}`}
          handleValueChange={(property, value) =>
            handleObjectChange('salesCap', value, property)
          }
          handleOverrideChange={(value) =>
            handleObjectChange('overrides', value, 'salesCap')
          }
          handleClick={handleClick}
          prefix=""
          suffix=""
        />
        <SimpleRow
          value={company.cocLong}
          override={company.overrides.cocLong}
          label="Cost of Capital"
          currentYear={`${calculateCostOfCapital(company, market).toFixed(2)}%`}
          defaultLongValue={calculateCostOfCapitalLong(company, market)}
          handleValueChange={(value) => handleChange('cocLong', value)}
          handleOverrideChange={(value) =>
            handleObjectChange('overrides', value, 'cocLong')
          }
          handleClick={handleClick}
          prefix=""
          suffix="%"
        />
        <SimpleRow
          value={company.rocLong}
          override={company.overrides.rocLong}
          label="Return on Capital"
          currentYear={`${calculateReturnOnCapital(company).toFixed(2)}%`}
          defaultLongValue={calculateReturnOnCapitalLong(company, market)}
          handleValueChange={(value) => handleChange('rocLong', value)}
          handleOverrideChange={(value) =>
            handleObjectChange('overrides', value, 'rocLong')
          }
          handleClick={handleClick}
          prefix=""
          suffix="%"
        />
        <SimpleRow
          value={company.taxRateEffectiveLong}
          override={company.overrides.taxRateEffectiveLong}
          label="Effective Tax Rate"
          currentYear={`${company.taxRateEffective.toFixed(2)}%`}
          defaultLongValue={marketData.taxRate}
          handleValueChange={(value) =>
            handleChange('taxRateEffectiveLong', value)
          }
          handleOverrideChange={(value) =>
            handleObjectChange('overrides', value, 'taxRateEffectiveLong')
          }
          handleClick={handleClick}
          prefix=""
          suffix="%"
        />
        <SimpleRow
          value={company.rfrLong}
          override={company.overrides.rfrLong}
          label="Risk Free Rate"
          currentYear={`${rfr.toFixed(2)}%`}
          defaultLongValue={calculateRiskFreeRateLong(company, market)}
          handleValueChange={(value) => handleChange('rfrLong', value)}
          handleOverrideChange={(value) =>
            handleObjectChange('overrides', value, 'rfrLong')
          }
          handleClick={handleClick}
          prefix=""
          suffix="%"
        />
        <SimpleRow
          value={company.failureChance}
          override={company.overrides.failureChance}
          label="Chance of Failure"
          currentYear=""
          defaultLongValue={0}
          handleValueChange={(value) => handleChange('failureChance', value)}
          handleOverrideChange={(value) =>
            handleObjectChange('overrides', value, 'failureChance')
          }
          handleClick={handleClick}
          prefix=""
          suffix="%"
        />
      </Grid>
      {chartSelect !== '' && (
        <LazyPart name="chart">
          <ProjectionChart company={company} label={chartSelect} />
        </LazyPart>
      )}
    </Box>
  );
};

export default FutureProjectionsPanel;
