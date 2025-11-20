"use strict";

/** Routes for users. */

const jsonschema = require("jsonschema");

const express = require("express");
const {
  ensureLoggedIn,
  ensureAdmin,
  ensureLoggedInOrAdmin,
} = require("../middleware/auth");
const { BadRequestError } = require("../expressError");
const User = require("../models/user");
const Job = require("../models/job");
const { createToken } = require("../helpers/tokens");
const userAdminNew = require("../schemas/userAdminNew.json");
const userUpdateSchema = require("../schemas/userUpdate.json");
const generator = require("generate-password");

const router = express.Router();

/** POST / { user }  => { user, token }
 *
 * Adds a new user. This is not the registration endpoint --- instead, this is
 * only for admin users to add new users. The new user being added can be an
 * admin.
 *
 * This returns the newly created user and an authentication token for them:
 *  {user: { username, firstName, lastName, email, isAdmin }, token }
 *
 * Authorization required: admin
 **/

router.post("/", ensureAdmin, async function (req, res, next) {
  try {
    const validator = jsonschema.validate(req.body, userAdminNew);
    if (!validator.valid) {
      const errs = validator.errors.map((e) => e.stack);
      throw new BadRequestError(errs);
    }

    // generates a random password
    const password = generator.generate({
      length: 12,
      numbers: true,
      symbols: true,
      uppercase: true,
      lowercase: true,
      excludeSimilarCharacters: false,
      strict: true,
    });

    const { username, firstName, lastName, email, isAdmin } = req.body;

    const data = {
      username,
      password,
      firstName,
      lastName,
      email,
      isAdmin,
    };

    const user = await User.register(data);
    const token = createToken(user);
    return res.status(201).json({ user, token, oneUsePassword: password });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST / [username]/jobs/[job_id] => {applied: job_id}
 *
 * Returns an obj of job id that was applied to
 *
 * Authorization: logged in or admin
 */
router.post(
  "/:username/jobs/:id",
  ensureLoggedInOrAdmin,
  async function (req, res, next) {
    try {
      const { username, id } = req.params;
      const jobId = parseInt(id);

      const apply = await User.apply(username, jobId);

      return res.json({ applied: apply.job_id });
    } catch (err) {
      return next(err);
    }
  }
);

/** GET / => { users: [ {username, firstName, lastName, email }, ... ] }
 *
 * Returns list of all users.
 *
 * Authorization required: admin
 **/

router.get("/", ensureAdmin, async function (req, res, next) {
  try {
    const users = await User.findAll();
    return res.json({ users });
  } catch (err) {
    return next(err);
  }
});

/** GET /[username] => { user }
 *
 * Returns { username, firstName, lastName, isAdmin }
 *
 * Authorization required: login
 **/

router.get(
  "/:username",
  ensureLoggedInOrAdmin,
  async function (req, res, next) {
    try {
      const { user, jobs } = await User.get(req.params.username);
      return res.json({ user, jobs });
    } catch (err) {
      return next(err);
    }
  }
);

/** PATCH /[username] { user } => { user }
 *
 * Data can include:
 *   { firstName, lastName, password, email }
 *
 * Returns { username, firstName, lastName, email, isAdmin }
 *
 * Authorization required: login
 **/

router.patch(
  "/:username",
  ensureLoggedInOrAdmin,
  async function (req, res, next) {
    try {
      const validator = jsonschema.validate(req.body, userUpdateSchema);
      if (!validator.valid) {
        const errs = validator.errors.map((e) => e.stack);
        throw new BadRequestError(errs);
      }

      const user = await User.update(req.params.username, req.body);
      return res.json({ user });
    } catch (err) {
      return next(err);
    }
  }
);

/** DELETE /[username]  =>  { deleted: username }
 *
 * Authorization required: login
 **/

router.delete(
  "/:username",
  ensureLoggedInOrAdmin,
  async function (req, res, next) {
    try {
      await User.remove(req.params.username);
      return res.json({ deleted: req.params.username });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
