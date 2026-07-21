/**
 * Shared TypeScript-style JSDoc typedefs for IDE support.
 * @typedef {Object} User
 * @property {number} id
 * @property {string} email
 * @property {string} first_name
 * @property {string} last_name
 * @property {string[]=} permissions
 * @property {{ slug: string, name: string }=} role
 */

/**
 * @typedef {Object} Project
 * @property {number} id
 * @property {string} name
 * @property {string} slug
 * @property {string=} client_name
 * @property {string} status
 * @property {string} color_theme
 */

/**
 * @typedef {Object} Task
 * @property {number} id
 * @property {string} task_key
 * @property {string} title
 * @property {string} priority
 * @property {number} project_id
 */

export {};
