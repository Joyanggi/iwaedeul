// Expo SQLite migration bundle.
import journal from './meta/_journal.json'
import m0000 from './0000_calm_master_chief.sql'
import m0001 from './0001_sync_ledger.sql'
import m0002 from './0002_managed_catalog.sql'

export default { journal, migrations: { m0000, m0001, m0002 } }
