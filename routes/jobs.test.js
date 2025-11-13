"use strict";

const request = require("supertest");

const db = require("../db");
const app = require("../app");
const { createToken } = require("../helpers/tokens");

const {
  commonBeforeAll,
  commonBeforeEach,
  commonAfterEach,
  commonAfterAll,
  u1Token,
  job1,
} = require("./_testCommon");

beforeAll(commonBeforeAll);
beforeEach(commonBeforeEach);
afterEach(commonAfterEach);
afterAll(commonAfterAll);

/************************************** POST /jobs */

describe("POST /jobs", function () {
  const newJob = {
    title: "New Job",
    salary: 150000,
    equity: 0,
    company_handle: "c1",
  };

  test("ok for admins", async function () {
    const u1Token = createToken({ username: "u1", isAdmin: true });
    const resp = await request(app)
      .post("/jobs")
      .send(newJob)
      .set("authorization", `Bearer ${u1Token}`);
    expect(resp.statusCode).toEqual(201);
    expect(resp.body).toEqual({
      job: {
        id: expect.any(Number),
        title: "New Job",
        salary: 150000,
        equity: "0",
        company_handle: "c1",
      },
    });
  });

  test("bad request with missing data", async function () {
    const u1Token = createToken({ username: "u1", isAdmin: true });
    const resp = await request(app)
      .post("/jobs")
      .send({
        title: "New Job",
        salary: 150000,
      })
      .set("authorization", `Bearer ${u1Token}`);
    expect(resp.statusCode).toEqual(400);
  });

  test("bad request with invalid data", async function () {
    const u1Token = createToken({ username: "u1", isAdmin: true });
    const resp = await request(app)
      .post("/jobs")
      .send({
        title: "New Job",
        salary: 150000,
        equity: "0",
        company_handle: "notAHandle",
      })
      .set("authorization", `Bearer ${u1Token}`);
    expect(resp.statusCode).toEqual(400);
  });

  test("bad request with invalid token", async function () {
    const resp = await request(app)
      .post("/jobs")
      .send(newJob)
      .set("authorization", `Bearer ${u1Token}`);
    expect(resp.statusCode).toEqual(401);
  });
});

/************************************** GET /jobs */

describe("GET /jobs", function () {
  test("ok for anon", async function () {
    const resp = await request(app).get("/jobs");
    expect(resp.body).toEqual({
      jobs: [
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
      ],
    });
  });

  test("ok with title filter", async function () {
    const resp = await request(app).get("/jobs?title=job");
    expect(resp.body).toEqual({
      jobs: [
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
      ],
    });
  });

  test("ok with all filters", async function () {
    const resp = await request(app).get(
      "/jobs?title=job&minSalary=80000&hasEquity=false"
    );
    expect(resp.body).toEqual({
      jobs: [
        {
          id: job1().id,
          title: "job1",
          salary: 100000,
          equity: "0",
          company_handle: "c1",
        },
      ],
    });
  });

  test("fails: test next() handler", async function () {
    const u1Token = createToken({ username: "u1", isAdmin: true });
    // there's no normal failure event which will cause this route to fail ---
    // thus making it hard to test that the error-handler works with it. This
    // should cause an error, all right :)
    await db.query("DROP TABLE jobs CASCADE");
    const resp = await request(app)
      .get("/jobs")
      .set("authorization", `Bearer ${u1Token}`);
    expect(resp.statusCode).toEqual(500);
  });
});

/************************************** GET /jobs/:id */

describe("GET /jobs/:id", function () {
  test("works for anon", async function () {
    const resp = await request(app).get(`/jobs/${job1().id}`);
    expect(resp.body).toEqual({
      job: {
        id: job1().id,
        title: "job1",
        salary: 100000,
        equity: "0",
        company_handle: "c1",
      },
    });
  });

  test("not found for no such job", async function () {
    const resp = await request(app).get(`/jobs/0`);
    expect(resp.statusCode).toEqual(404);
  });
});

/************************************** PATCH /jobs/:id */

describe("PATCH /jobs/:id", function () {
  test("works for admins", async function () {
    const u1Token = createToken({ username: "u1", isAdmin: true });
    const resp = await request(app)
      .patch(`/jobs/${job1().id}`)
      .send({
        salary: 300000,
      })
      .set("authorization", `Bearer ${u1Token}`);
    expect(resp.body).toEqual({
      job: {
        id: job1().id,
        title: "job1",
        salary: 300000,
        equity: "0",
        company_handle: "c1",
      },
    });
  });

  test("unauth for anon", async function () {
    const resp = await request(app).patch(`/jobs/${job1().id}`).send({
      salary: 300000,
    });
    expect(resp.statusCode).toEqual(401);
  });

  test("unauth for non admin", async function () {
    const resp = await request(app)
      .patch(`/jobs/${job1().id}`)
      .send({
        salary: 300000,
      })
      .set("authorization", `Bearer ${u1Token}`);
    expect(resp.statusCode).toEqual(401);
  });

  test("not found on no such job", async function () {
    const u1Token = createToken({ username: "u1", isAdmin: true });
    const resp = await request(app)
      .patch(`/jobs/0`)
      .send({
        salary: 300000,
      })
      .set("authorization", `Bearer ${u1Token}`);
    expect(resp.statusCode).toEqual(404);
  });
});

/************************************** DELETE /jobs/:id */

describe("DELETE /jobs/:id", function () {
  test("works for users", async function () {
    const u1Token = createToken({ username: "u1", isAdmin: true });
    const resp = await request(app)
      .delete(`/jobs/${job1().id}`)
      .set("authorization", `Bearer ${u1Token}`);
    expect(resp.body).toEqual({ deleted: `${job1().id}` });
  });

  test("unauth for anon", async function () {
    const resp = await request(app).delete(`/jobs/${job1().id}`);
    expect(resp.statusCode).toEqual(401);
  });

  test("unauth for non admin", async function () {
    const resp = await request(app)
      .delete(`/jobs/${job1().id}`)
      .set("authorization", `Bearer ${u1Token}`);
    expect(resp.statusCode).toEqual(401);
  });

  test("not found for no such job", async function () {
    const u1Token = createToken({ username: "u1", isAdmin: true });
    const resp = await request(app)
      .delete(`/jobs/0`)
      .set("authorization", `Bearer ${u1Token}`);
    expect(resp.statusCode).toEqual(404);
  });
});
