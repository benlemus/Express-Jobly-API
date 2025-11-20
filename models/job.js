"use strict";

const db = require("../db");
const { BadRequestError, NotFoundError } = require("../expressError");
const { sqlForPartialUpdate } = require("../helpers/sql");

/** Related functions for companies. */

class Job {
  /** Create a job (from data), update db, return new job data.
   *
   * data should be { title, salary, equity, company_handle }
   *
   * Returns { id, title, salary, equity, company_handle }
   *
   * Throws BadRequestError if job already in database.
   * */

  static async create({ title, salary, equity, company_handle }) {
    const duplicateCheck = await db.query(
      `SELECT title
           FROM jobs
           WHERE title = $1 AND 
           salary = $2 AND 
           company_handle = $3`,
      [title, salary, company_handle]
    );

    if (duplicateCheck.rows[0])
      throw new BadRequestError(
        `Duplicate company: ${title} at ${company_handle}`
      );

    const checkCompanyHandle = await db.query(
      `SELECT handle
        FROM companies
        WHERE handle = $1`,
      [company_handle]
    );

    if (!checkCompanyHandle.rows[0])
      throw new BadRequestError(`Company Handle Not Valid: ${company_handle}`);

    const result = await db.query(
      `INSERT INTO jobs
           (title, salary, equity, company_handle)
           VALUES ($1, $2, $3, $4)
           RETURNING id, title, salary, equity, company_handle`,
      [title, salary, equity, company_handle]
    );
    const job = result.rows[0];

    return job;
  }

  /** Find all jobs.
   *
   * Returns [{ id, title, salary, equity, company_handle }, ...]
   * */

  static async findAll(filters = {}) {
    let jobsRes;

    // check for query params, if none then get all
    if (Object.keys(filters).length === 0) {
      jobsRes = await db.query(
        `SELECT id,
                title,
                salary,
                equity,
                company_handle
           FROM jobs
           ORDER BY title`
      );
    } else {
      const cols = [];
      const vals = [];
      let indx = 1;

      // gets title, minSalary, hasEquity, pushes value and query
      if (filters.title) {
        cols.push(`title ILIKE $${indx++}`);
        vals.push(`%${filters.title}%`);
      }
      if (filters.minSalary) {
        cols.push(`salary >= $${indx++}`);
        vals.push(filters.minSalary);
      }
      if (filters.hasEquity == true) {
        cols.push(`equity > 0`);
      }
      // joins all queries if multiple
      const filterCols = cols.join(" AND ");

      jobsRes = await db.query(
        `SELECT id,
                title,
                salary,
                equity,
                company_handle
           FROM jobs
           WHERE ${filterCols}
           ORDER BY title`,
        [...vals]
      );
    }
    return jobsRes.rows;
  }

  /** Given a job id, return data about job.
   *
   * Returns { id, title, salary, equity, company_handle }
   *
   *
   * Throws NotFoundError if not found.
   **/

  static async get(id) {
    const jobRes = await db.query(
      `SELECT id,
              title,
              salary,
              equity,
              company_handle
           FROM jobs
           WHERE id = $1`,
      [id]
    );

    const job = jobRes.rows[0];

    if (!job) throw new NotFoundError(`No job with id: ${id}`);

    return job;
  }

  /** Given a company handle, return data about jobs.
   *
   * Returns [{ id, title, salary, equity, company_handle }]
   *
   *
   * Throws NotFoundError if not found.
   **/

  static async getByCompany(handle) {
    const jobRes = await db.query(
      `SELECT id,
              title,
              salary,
              equity
           FROM jobs
           WHERE company_handle = $1
           ORDER BY title`,
      [handle]
    );

    const jobs = jobRes.rows;

    return jobs;
  }

  /** Update job data with `data`.
   *
   * This is a "partial update" --- it's fine if data doesn't contain all the
   * fields; this only changes provided ones.
   *
   * Data can include: {title, salary, equity}
   *
   * Returns {id, title, salary, equity, company_handle}
   *
   * Throws NotFoundError if not found.
   */

  static async update(id, data) {
    const { setCols, values } = sqlForPartialUpdate(data, {
      title: "title",
      salary: "salary",
      equity: "equity",
    });
    const handleVarIdx = "$" + (values.length + 1);

    const querySql = `UPDATE jobs 
                      SET ${setCols} 
                      WHERE id = ${handleVarIdx} 
                      RETURNING id,
                                title, 
                                salary, 
                                equity, 
                                company_handle`;
    const result = await db.query(querySql, [...values, id]);
    const job = result.rows[0];

    if (!job) throw new NotFoundError(`No job with id: ${id}`);

    return job;
  }

  /** Delete given job from database; returns undefined.
   *
   * Throws NotFoundError if job not found.
   **/

  static async remove(id) {
    const result = await db.query(
      `DELETE
           FROM jobs
           WHERE id = $1
           RETURNING id`,
      [id]
    );
    const job = result.rows[0];

    if (!job) throw new NotFoundError(`No job with id: ${id}`);
  }
}

module.exports = Job;
