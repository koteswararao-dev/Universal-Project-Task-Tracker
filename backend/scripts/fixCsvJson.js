require('dotenv').config();
const { sequelize, CsvImport } = require('../src/models');
const csvService = require('../src/services/csvService');

(async () => {
  await sequelize.authenticate();

  // Repair any double-encoded JSON in existing imports
  const all = await CsvImport.findAll();
  for (const row of all) {
    const rawMap = row.getDataValue('column_mapping');
    const rawErr = row.getDataValue('error_log');
    const rawPrev = row.getDataValue('preview_data');
    const fixes = {};

    const coerce = (v) => {
      if (v == null || typeof v === 'object') return v;
      if (typeof v === 'string') {
        try {
          let p = JSON.parse(v);
          if (typeof p === 'string') p = JSON.parse(p);
          return p;
        } catch {
          return null;
        }
      }
      return v;
    };

    if (typeof rawMap === 'string') fixes.column_mapping = coerce(rawMap);
    if (typeof rawErr === 'string') fixes.error_log = coerce(rawErr);
    if (typeof rawPrev === 'string') fixes.preview_data = coerce(rawPrev);

    if (Object.keys(fixes).length) {
      await row.update(fixes);
      console.log('Repaired import', row.id, Object.keys(fixes));
    }
  }

  const latest = await CsvImport.findOne({ order: [['id', 'DESC']] });
  if (!latest) {
    console.log('No imports to validate');
    process.exit(0);
  }

  console.log('Re-validating import', latest.id);
  console.log('mapping.title =', latest.column_mapping?.title);
  const result = await csvService.validateImport(latest.id);
  console.log({
    total: result.total_rows,
    valid: result.valid_rows,
    invalid: result.invalid_rows,
    mappingType: typeof result.column_mapping,
    titleMappedTo: result.column_mapping?.title,
    firstError: (result.error_log || [])[0],
  });
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
