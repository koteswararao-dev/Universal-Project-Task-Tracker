const fs = require('fs');
const csv = require('csv-parser');
const {
  CsvImport,
  Task,
  WorkflowStatus,
  User,
  Project,
  ProjectUser,
} = require('../models');
const { AppError } = require('../utils/errors');
const { CSV_MAPPABLE_FIELDS, AUDIT_ACTIONS, TASK_PRIORITIES } = require('../constants');
const { writeAudit } = require('../middleware/audit');
const config = require('../config');
const logger = require('../utils/logger');
const { parseJsonField } = require('../utils/parseJsonField');

const PREVIEW_LIMIT = 25;
const BATCH_SIZE = 500;

const getMapping = (record) => {
  const mapping = parseJsonField(record.column_mapping, null) || parseJsonField(record.get?.('column_mapping'), null);
  if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) {
    return null;
  }
  return mapping;
};

/** Normalize header for matching (strip BOM, spaces, case) */
const normalizeHeader = (h) =>
  String(h || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s_\-]+/g, '');

const HEADER_ALIASES = {
  title: ['title', 'taskname', 'task', 'name', 'tasktitle', 'summary'],
  description: ['description', 'desc', 'details', 'notes'],
  priority: ['priority', 'prio'],
  status: ['status', 'state', 'workflowstatus'],
  module: ['module'],
  feature: ['feature'],
  assignee: ['assignee', 'assignedto', 'owner', 'email', 'assigneeemail', 'user'],
  due_date: ['duedate', 'due', 'deadline', 'enddate'],
  start_date: ['startdate', 'start', 'begindate'],
  estimated_hours: ['estimatedhours', 'estimate', 'hours', 'esthours'],
  sprint: ['sprint', 'iteration'],
  tags: ['tags', 'labels'],
  risk: ['risk'],
};

const cleanHeader = (header) => String(header || '').replace(/^\uFEFF/, '').trim();

const parseCsvFile = (filePath) =>
  new Promise((resolve, reject) => {
    const rows = [];
    let headers = [];
    fs.createReadStream(filePath)
      .pipe(
        csv({
          mapHeaders: ({ header }) => cleanHeader(header),
          mapValues: ({ value }) => (typeof value === 'string' ? value.trim() : value),
        })
      )
      .on('headers', (h) => {
        headers = h.map(cleanHeader);
      })
      .on('data', (row) => {
        // Re-key row with cleaned headers in case of residual BOM keys
        const cleaned = {};
        Object.entries(row).forEach(([k, v]) => {
          cleaned[cleanHeader(k)] = typeof v === 'string' ? v.trim() : v;
        });
        if (rows.length < config.upload.csvMaxRows) rows.push(cleaned);
      })
      .on('end', () => resolve({ headers, rows }))
      .on('error', reject);
  });

/** Guess field → CSV header mapping from aliases */
const autoMapColumns = (headers) => {
  const mapping = {};
  const normalized = headers.map((h) => ({ raw: h, norm: normalizeHeader(h) }));

  for (const field of CSV_MAPPABLE_FIELDS) {
    const aliases = HEADER_ALIASES[field.key] || [normalizeHeader(field.label), field.key];
    const hit = normalized.find((h) => aliases.includes(h.norm));
    if (hit) mapping[field.key] = hit.raw;
  }
  return mapping;
};

/** Resolve mapped header against actual row keys (case/BOM safe) */
const cellValue = (row, mappedHeader) => {
  if (!mappedHeader) return '';
  if (row[mappedHeader] != null && row[mappedHeader] !== '') return String(row[mappedHeader]).trim();
  const want = normalizeHeader(mappedHeader);
  const key = Object.keys(row).find((k) => normalizeHeader(k) === want);
  return key ? String(row[key] || '').trim() : '';
};

const uploadCsv = async ({ projectId, file, actor }) => {
  const project = await Project.findByPk(projectId);
  if (!project) throw new AppError('Project not found', 404);

  const record = await CsvImport.create({
    project_id: projectId,
    uploaded_by: actor.id,
    file_name: file.originalname,
    storage_path: file.path,
    status: 'uploaded',
  });

  const { headers, rows } = await parseCsvFile(file.path);
  const suggestedMapping = autoMapColumns(headers);

  await record.update({
    total_rows: rows.length,
    preview_data: { headers, sample: rows.slice(0, PREVIEW_LIMIT), suggestedMapping },
    column_mapping: suggestedMapping,
  });

  await writeAudit({
    userId: actor.id,
    action: AUDIT_ACTIONS.CSV_UPLOAD,
    entityType: 'csv_import',
    entityId: record.id,
    newValues: { project_id: projectId, file: file.originalname, rows: rows.length },
  });

  return {
    import: record,
    headers,
    mappableFields: CSV_MAPPABLE_FIELDS,
    preview: rows.slice(0, PREVIEW_LIMIT),
    suggestedMapping,
  };
};

const saveMapping = async (importId, columnMapping) => {
  const record = await CsvImport.findByPk(importId);
  if (!record) throw new AppError('Import not found', 404);

  const mapping = parseJsonField(columnMapping, columnMapping);
  if (!mapping || typeof mapping !== 'object') {
    throw new AppError('Invalid column mapping', 400);
  }

  const required = CSV_MAPPABLE_FIELDS.filter((f) => f.required).map((f) => f.key);
  for (const key of required) {
    if (!mapping[key]) {
      throw new AppError(`Required field mapping missing: ${key}`, 400);
    }
  }

  await record.update({ column_mapping: mapping, status: 'mapped' });
  await record.reload();
  return record;
};

const parseDate = (value) => {
  if (!value || String(value).trim() === '') return { ok: true, value: null };
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return { ok: false, value: null };
  return { ok: true, value: d.toISOString().slice(0, 10) };
};

const normalizePriority = (v) => {
  if (!v) return 'medium';
  const p = String(v).toLowerCase().trim();
  if (TASK_PRIORITIES.includes(p)) return p;
  if (p === 'urgent') return 'critical';
  return null;
};

const normalizeStatusKey = (v) =>
  String(v || '')
    .toLowerCase()
    .trim()
    .replace(/[\s\-]+/g, '_');

/**
 * Validate mapped CSV rows: missing data, invalid dates, duplicates.
 */
const validateImport = async (importId) => {
  const record = await CsvImport.findByPk(importId);
  if (!record) throw new AppError('Import not found', 404);

  const mapping = getMapping(record);
  if (!mapping || !mapping.title) {
    throw new AppError('Column mapping required (Task Name / title)', 400);
  }

  await record.update({ status: 'validating' });
  const { rows } = await parseCsvFile(record.storage_path);

  const existingTitles = new Set(
    (
      await Task.findAll({
        where: { project_id: record.project_id },
        attributes: ['title'],
      })
    ).map((t) => t.title.toLowerCase().trim())
  );

  const seenInFile = new Set();
  const errors = [];
  let valid = 0;
  let invalid = 0;
  let duplicates = 0;

  const statuses = await WorkflowStatus.findAll({
    where: { project_id: record.project_id },
  });
  const statusBySlug = Object.fromEntries(
    statuses.map((s) => [s.slug.toLowerCase(), s])
  );
  const statusByName = Object.fromEntries(
    statuses.map((s) => [s.name.toLowerCase(), s])
  );
  const statusByNorm = Object.fromEntries(
    statuses.map((s) => [normalizeStatusKey(s.name), s])
  );

  rows.forEach((row, idx) => {
    const rowNum = idx + 2; // header = 1
    const title = cellValue(row, mapping.title);
    const rowErrors = [];

    if (!title) rowErrors.push('Missing task name');

    const titleKey = title.toLowerCase();
    if (title && (existingTitles.has(titleKey) || seenInFile.has(titleKey))) {
      duplicates += 1;
      rowErrors.push('Duplicate task name');
    }
    if (title) seenInFile.add(titleKey);

    if (mapping.priority) {
      const raw = cellValue(row, mapping.priority);
      const p = normalizePriority(raw);
      if (raw && p === null) {
        rowErrors.push(`Invalid priority: ${raw}`);
      }
    }

    if (mapping.due_date) {
      const raw = cellValue(row, mapping.due_date);
      const d = parseDate(raw);
      if (raw && !d.ok) rowErrors.push(`Invalid due date: ${raw}`);
    }
    if (mapping.start_date) {
      const raw = cellValue(row, mapping.start_date);
      const d = parseDate(raw);
      if (raw && !d.ok) rowErrors.push(`Invalid start date: ${raw}`);
    }

    if (mapping.status) {
      const raw = cellValue(row, mapping.status);
      if (raw) {
        const s = raw.toLowerCase();
        const sn = normalizeStatusKey(raw);
        if (!statusBySlug[s] && !statusByName[s] && !statusByNorm[sn] && !statusBySlug[sn]) {
          rowErrors.push(`Unknown status: ${raw}`);
        }
      }
    }

    if (rowErrors.length) {
      invalid += 1;
      if (errors.length < 200) {
        errors.push({ row: rowNum, errors: rowErrors, data: row });
      }
    } else {
      valid += 1;
    }
  });

  await record.update({
    status: 'validated',
    valid_rows: valid,
    invalid_rows: invalid,
    duplicate_rows: duplicates,
    total_rows: rows.length,
    error_log: errors,
    preview_data: {
      ...parseJsonField(record.preview_data, {}),
      validationSummary: { valid, invalid, duplicates, total: rows.length },
    },
  });

  // Reload so JSON getters return clean objects to the client
  await record.reload();
  return record;
};

const ensureProjectMember = async (projectId, userId, role = 'member') => {
  if (!userId) return;
  const [row] = await ProjectUser.findOrCreate({
    where: { project_id: projectId, user_id: userId },
    defaults: {
      project_id: projectId,
      user_id: userId,
      project_role: role,
      is_active: true,
    },
  });
  if (!row.is_active) await row.update({ is_active: true });
};

/**
 * Efficient bulk import using batched inserts.
 */
const executeImport = async (importId, actor, { skipInvalid = true } = {}) => {
  const record = await CsvImport.findByPk(importId);
  if (!record) throw new AppError('Import not found', 404);
  if (!['validated', 'mapped'].includes(record.status)) {
    throw new AppError('Import must be validated before execution', 400);
  }

  await record.update({ status: 'importing' });

  try {
    const { rows } = await parseCsvFile(record.storage_path);
    const mapping = getMapping(record);
    if (!mapping || !mapping.title) {
      throw new AppError('Column mapping required (Task Name / title)', 400);
    }

    const statuses = await WorkflowStatus.findAll({
      where: { project_id: record.project_id },
    });
    const defaultStatus = statuses.find((s) => s.slug === 'new') || statuses[0];
    if (!defaultStatus) throw new AppError('No workflow statuses for project', 400);

    const statusBySlug = Object.fromEntries(
      statuses.map((s) => [s.slug.toLowerCase(), s])
    );
    const statusByName = Object.fromEntries(
      statuses.map((s) => [s.name.toLowerCase(), s])
    );
    const statusByNorm = Object.fromEntries(
      statuses.map((s) => [normalizeStatusKey(s.name), s])
    );

    const users = await User.findAll({
      attributes: ['id', 'email', 'first_name', 'last_name'],
    });
    const userByEmail = Object.fromEntries(
      users.map((u) => [u.email.toLowerCase(), u.id])
    );

    const project = await Project.findByPk(record.project_id);
    const prefix = (project.slug || 'TSK').substring(0, 6).toUpperCase();
    let seq = await Task.count({
      where: { project_id: record.project_id },
      paranoid: false,
    });

    const existingTitles = new Set(
      (
        await Task.findAll({
          where: { project_id: record.project_id },
          attributes: ['title'],
        })
      ).map((t) => t.title.toLowerCase().trim())
    );

    let imported = 0;
    const batch = [];
    const memberIds = new Set();

    const flush = async () => {
      if (!batch.length) return;
      await Task.bulkCreate(batch, { ignoreDuplicates: true });
      imported += batch.length;
      batch.length = 0;
      await record.update({ imported_rows: imported });
    };

    for (const row of rows) {
      const title = cellValue(row, mapping.title);
      if (!title) continue;
      const titleKey = title.toLowerCase();
      if (existingTitles.has(titleKey)) continue;
      existingTitles.add(titleKey);

      let statusId = defaultStatus.id;
      if (mapping.status) {
        const raw = cellValue(row, mapping.status);
        if (raw) {
          const s = raw.toLowerCase();
          const sn = normalizeStatusKey(raw);
          const st = statusBySlug[s] || statusByName[s] || statusByNorm[sn] || statusBySlug[sn];
          if (st) statusId = st.id;
          else if (!skipInvalid) continue;
        }
      }

      const dueRaw = mapping.due_date ? cellValue(row, mapping.due_date) : '';
      const startRaw = mapping.start_date ? cellValue(row, mapping.start_date) : '';
      const due = parseDate(dueRaw);
      const start = parseDate(startRaw);

      let priority = 'medium';
      if (mapping.priority) {
        const p = normalizePriority(cellValue(row, mapping.priority));
        if (p) priority = p;
      }

      let assignedTo = null;
      if (mapping.assignee) {
        const a = cellValue(row, mapping.assignee).toLowerCase();
        if (a) {
          assignedTo = userByEmail[a] || null;
          if (assignedTo) memberIds.add(assignedTo);
        }
      }

      seq += 1;
      batch.push({
        task_key: `${prefix}-${seq}`,
        project_id: record.project_id,
        title,
        description: mapping.description ? cellValue(row, mapping.description) || null : null,
        priority,
        status_id: statusId,
        assigned_to: assignedTo,
        created_by: actor.id,
        reporter_id: actor.id,
        module: mapping.module ? cellValue(row, mapping.module) || null : null,
        feature: mapping.feature ? cellValue(row, mapping.feature) || null : null,
        due_date: due.ok ? due.value : null,
        start_date: start.ok ? start.value : null,
        estimated_hours:
          mapping.estimated_hours && cellValue(row, mapping.estimated_hours)
            ? parseFloat(cellValue(row, mapping.estimated_hours)) || null
            : null,
        sprint: mapping.sprint ? cellValue(row, mapping.sprint) || null : null,
        tags:
          mapping.tags && cellValue(row, mapping.tags)
            ? String(cellValue(row, mapping.tags))
                .split(/[,;]/)
                .map((t) => t.trim())
                .filter(Boolean)
            : [],
        risk: mapping.risk
          ? String(cellValue(row, mapping.risk) || 'none').toLowerCase()
          : 'none',
      });

      if (batch.length >= BATCH_SIZE) await flush();
    }

    await flush();

    // Ensure assignees can see the project (project admin / users)
    for (const uid of memberIds) {
      await ensureProjectMember(record.project_id, uid, 'member');
    }

    await record.update({
      status: 'completed',
      imported_rows: imported,
      completed_at: new Date(),
    });

    await writeAudit({
      userId: actor.id,
      action: AUDIT_ACTIONS.CSV_IMPORT,
      entityType: 'csv_import',
      entityId: record.id,
      newValues: { imported, members_added: memberIds.size },
    });

    return record;
  } catch (err) {
    logger.error('CSV import failed', { err: err.message, importId });
    await record.update({
      status: 'failed',
      error_log: [...(record.error_log || []), { fatal: err.message }],
    });
    throw err;
  }
};

const getImport = async (id) => {
  const record = await CsvImport.findByPk(id, {
    include: [
      { model: Project, as: 'project', attributes: ['id', 'name'] },
      { model: User, as: 'uploader', attributes: ['id', 'first_name', 'last_name', 'email'] },
    ],
  });
  if (!record) throw new AppError('Import not found', 404);
  return record;
};

const listImports = async (projectId) =>
  CsvImport.findAll({
    where: { project_id: projectId },
    order: [['created_at', 'DESC']],
  });

module.exports = {
  uploadCsv,
  saveMapping,
  validateImport,
  executeImport,
  getImport,
  listImports,
  autoMapColumns,
  CSV_MAPPABLE_FIELDS,
};
