### Cron

You'll need to setup cron to run these scripts regularly as intended

```bash
crontab -e
```

On here you will need to add the following entries.

Note that the sec update pipeline should run after 3 am ET, so adjust your hour
entry accordingly.

``` 
0 0 * * * /opt/Ginzu-Valuation/Pipeline/run_rfr_update_sqlite.sh >> /var/log/Ginzu-Valuation/rfr_cron.log 2>&1
0 4 * * * /opt/Ginzu-Valuation/Pipeline/run_sec_update_pipeline.sh >> /var/log/Ginzu-Valuation/sec_cron.log 2>&1
```

Always test these to ensure that proper permissions are set for your scripts.

Also ensure that the shell scripts are using the correct directory location.

### Ticker list

The SEC job copies `common/ticker.txt` into the database's `ticker_cik` table on
each run, so an edit to the list reaches that table at the next run. To copy it
without waiting:

```bash
python3 ticker_cik.py
```

The database's tables must exist first: see [db](../db/README.md).

### Tests

The tests run the SEC pipeline on real SEC responses saved in `tests/fixtures`, so
they don't need a `.env` or a network connection.

```bash
pip install -r requirements-dev.txt
python -m pytest
```

### Companies that move to a new CIK

After a reorganization, a company can start filing under a new CIK. Add the old and
new CIKs to `MOVED_CIKS` in `sec_update_pipeline.py` to keep its history.
