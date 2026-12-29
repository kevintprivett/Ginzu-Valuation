import { Component, Suspense } from 'react';
import { Alert, Typography } from '@mui/material';

// Wraps a lazily loaded part so a failed download shows a message in its place
// instead of unmounting the whole app. It also catches errors thrown while the
// part renders, so the message doesn't blame the download. React keeps a failed
// lazy import, so only a page reload tries again.
class LazyPart extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    const { name, children } = this.props;

    if (this.state.failed) {
      return (
        <Alert severity="error">
          {`Couldn't show the ${name}. Reload the page to try again.`}
        </Alert>
      );
    }

    return (
      <Suspense fallback={<Typography>{`Loading ${name}…`}</Typography>}>
        {children}
      </Suspense>
    );
  }
}

export default LazyPart;
