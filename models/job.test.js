"use strict";

const db = require("../db.js");
const { BadRequestError, NotFoundError } = require("../expressError");
const Job = require("./job");
const {
  commonBeforeAll,
  commonBeforeEach,
  commonAfterEach,
  commonAfterAll,
  job1,
} = require("./_testCommon");

beforeAll(commonBeforeAll);
beforeEach(commonBeforeEach);
afterEach(commonAfterEach);
afterAll(commonAfterAll);

/************************************** create */

describe("create", function () {
  const newJob = {
    title: "New Job",
    salary: 150000,
    equity: "0",
    company_handle: "c1",
  };

  test("works", async function () {
    let job = await Job.create(newJob);
    expect(job).toEqual({
      id: expect.any(Number),
      ...newJob,
    });

    const result = await db.query(
      `SELECT title, salary, equity, company_handle
           FROM jobs
           WHERE id = ${job.id}`
    );
    expect(result.rows).toEqual([
      {
        title: "New Job",
        salary: 150000,
        equity: "0",
        company_handle: "c1",
      },
    ]);
  });

  test("bad request with dupe", async function () {
    try {
      await Job.create(newJob);
      await Job.create(newJob);
      fail();
    } catch (err) {
      expect(err instanceof BadRequestError).toBeTruthy();
    }
  });
});

/************************************** findAll */

describe("findAll", function () {
  test("works: no filter", async function () {
    let jobs = await Job.findAll();
    expect(jobs).toEqual([
      {
        id: job1().id,
        title: "job1",
        salary: 100000,
        equity: "0",
        company_handle: "c1",
      },
      {
        id: expect.any(Number),
        title: "job2",
        salary: 70000,
        equity: "0.5",
        company_handle: "c2",
      },
    ]);
  });
  test("works: with filter (just title)", async function () {
    const filters = { title: "job1" };
    let jobs = await Job.findAll(filters);
    expect(jobs).toEqual([
      {
        id: job1().id,
        title: "job1",
        salary: 100000,
        equity: "0",
        company_handle: "c1",
      },
    ]);
  });
  test("works: with filter (title, minSalary, hasEquity)", async function () {
    const filters = { title: "job2", minSalary: 50000, hasEquity: true };
    let jobs = await Job.findAll(filters);
    expect(jobs).toEqual([
      {
        id: expect.any(Number),
        title: "job2",
        salary: 70000,
        equity: "0.5",
        company_handle: "c2",
      },
    ]);
  });
});

/************************************** get */

describe("get", function () {
  test("works", async function () {
    console.log(job1);
    let job = await Job.get(job1().id);
    expect(job).toEqual({
      id: job1().id,
      title: "job1",
      salary: 100000,
      equity: "0",
      company_handle: "c1",
    });
  });

  test("not found if no such job", async function () {
    try {
      await Job.get(0);
      fail();
    } catch (err) {
      expect(err instanceof NotFoundError).toBeTruthy();
    }
  });
});

/************************************** update */

describe("update", function () {
  const updateData = {
    title: "new title",
    salary: 500000,
    equity: 0.7,
  };

  test("works", async function () {
    let job = await Job.update(job1().id, updateData);
    expect(job).toEqual({
      id: job1().id,
      title: "new title",
      salary: 500000,
      equity: "0.7",
      company_handle: "c1",
    });

    const result = await db.query(
      `SELECT title, salary, equity, company_handle
           FROM jobs
           WHERE id = ${job1().id}`
    );
    expect(result.rows).toEqual([
      {
        title: "new title",
        salary: 500000,
        equity: "0.7",
        company_handle: "c1",
      },
    ]);
  });

  test("works: null fields", async function () {
    const updateDataSetNulls = {
      salary: null,
      equity: null,
    };

    let job = await Job.update(job1().id, updateDataSetNulls);
    expect(job).toEqual({
      id: job1().id,
      title: "job1",
      salary: null,
      equity: null,
      company_handle: "c1",
    });

    const result = await db.query(
      `SELECT title, salary, equity, company_handle
           FROM jobs
           WHERE id = ${job1().id}`
    );
    expect(result.rows).toEqual([
      {
        title: "job1",
        salary: null,
        equity: null,
        company_handle: "c1",
      },
    ]);
  });

  test("not found if no such job", async function () {
    try {
      await Job.update(0, updateData);
      fail();
    } catch (err) {
      expect(err instanceof NotFoundError).toBeTruthy();
    }
  });

  test("bad request with no data", async function () {
    try {
      await Job.update(job1.id, {});
      fail();
    } catch (err) {
      expect(err instanceof BadRequestError).toBeTruthy();
    }
  });
});

/************************************** remove */

describe("remove", function () {
  test("works", async function () {
    await Job.remove(job1().id);
    const res = await db.query(`SELECT id FROM jobs WHERE id=${job1().id}`);
    expect(res.rows.length).toEqual(0);
  });

  test("not found if no such job", async function () {
    try {
      await Job.remove(0);
      fail();
    } catch (err) {
      expect(err instanceof NotFoundError).toBeTruthy();
    }
  });
});
